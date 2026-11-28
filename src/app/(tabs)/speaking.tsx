import React, { useState, useEffect } from 'react';
import {
  Pressable,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { GestureResponderEvent } from 'react-native';
import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import axios, { isAxiosError } from 'axios';
import { useTheme } from '../../hooks/use-theme';

const speakingApiUrl =
  process.env.EXPO_PUBLIC_SPEAKING_API_URL ||
  (Platform.OS === 'android' ? 'http://10.0.2.2:5002' : 'http://localhost:5002');

const defaultQuestion = 'Describe a memorable event in your life.';

const criterionLabels: Record<string, string> = {
  FC: 'Fluency & Coherence',
  LR: 'Lexical Resource',
  GRA: 'Grammatical Range & Accuracy',
  P: 'Pronunciation',
};

interface EvaluationResult {
  overall_band?: number;
  criteria_scores?: Record<string, number | undefined>;
  feedback?: string | Record<string, string>;
}

interface SpeakingApiResponse {
  transcript?: string;
  evaluation?: EvaluationResult;
}

const getScoreEntries = (
  scores?: Record<string, number | undefined>
): [string, number][] => {
  if (!scores || typeof scores !== 'object' || Array.isArray(scores)) return [];
  return Object.entries(scores).reduce<[string, number][]>((entries, [key, score]) => {
    if (typeof score === 'number' && Number.isFinite(score)) entries.push([key, score]);
    return entries;
  }, []);
};

const getFeedbackEntries = (
  feedback?: string | Record<string, string>
): [string, string][] => {
  if (typeof feedback === 'string') return [['Overall Feedback', feedback]];
  if (!feedback || typeof feedback !== 'object' || Array.isArray(feedback)) return [];
  return Object.entries(feedback).filter(
    ([, text]) => typeof text === 'string' && text.trim().length > 0
  );
};

const formatTime = (seconds: number) => {
  const safeSeconds = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  const minutes = Math.floor(safeSeconds / 60);
  const remainingSeconds = String(safeSeconds % 60).padStart(2, '0');
  return `${minutes}:${remainingSeconds}`;
};

export default function IeltsSpeaking() {
  const theme = useTheme();
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderStatus = useAudioRecorderState(recorder);
  const player = useAudioPlayer(null);
  const playerStatus = useAudioPlayerStatus(player);
  const isRecording = recorderStatus.isRecording;
  const [audioUri, setAudioUri] = useState<string>('');
  const [progressWidth, setProgressWidth] = useState(0);

  const [question, setQuestion] = useState<string>(defaultQuestion);
  const [transcript, setTranscript] = useState<string>('');
  const [evaluation, setEvaluation] = useState<EvaluationResult | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');

  useEffect(() => {
    if (audioUri) player.replace(audioUri);
  }, [audioUri, player]);

  // --- Bắt đầu ghi âm ---
  const startRecording = async () => {
    try {
      setError('');
      setAudioUri('');
      setTranscript('');
      setEvaluation(null);

      const permission = await AudioModule.requestRecordingPermissionsAsync();
      if (!permission.granted) {
        setError('Cannot access microphone. Please grant recording permissions.');
        return;
      }

      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });

      player.pause();
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch (err) {
      setError('Cannot start recording. Please check your permissions.');
      console.error('Can not access microphone:', err);
    }
  };

  // --- Stop recording ---
  const stopRecording = async () => {
    if (!isRecording) return;

    try {
      await recorder.stop();
      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
      });

      const uri = recorder.uri;
      if (uri) {
        setAudioUri(uri);
      } else {
        setError('Cannot save the recorded audio. Please try recording again.');
      }
    } catch (err) {
      setError('Cannot stop or save the recording.');
      console.error('Error stopping recording:', err);
    }
  };

  // --- Phát lại / Tạm dừng đoạn ghi âm ---
  const handlePlayPause = async () => {
    if (!audioUri || !playerStatus.isLoaded) return;

    try {
      if (playerStatus.playing) {
        player.pause();
        return;
      }

      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
      });
      if (playerStatus.duration > 0 && playerStatus.currentTime >= playerStatus.duration) {
        await player.seekTo(0);
      }
      player.play();
    } catch (err) {
      console.error('Error playing audio:', err);
      setError('Error playing audio.');
    }
  };

  const handleSeek = (event: GestureResponderEvent) => {
    if (!playerStatus.isLoaded || playerStatus.duration <= 0 || progressWidth <= 0) {
      return;
    }

    const progress = Math.max(
      0,
      Math.min(event.nativeEvent.locationX / progressWidth, 1)
    );
    void player.seekTo(progress * playerStatus.duration).catch((err: unknown) => {
      setError('Could not seek in the recording.');
      console.error('Error seeking audio:', err);
    });
  };

  // --- Gửi file âm thanh lên Backend API để chấm điểm AI ---
  const handleEvaluate = async () => {
    if (!audioUri || !question.trim()) {
      setError('Please provide a question and record your response before scoring.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const formData = new FormData();
      if (Platform.OS === 'web') {
        const audioResponse = await fetch(audioUri);
        if (!audioResponse.ok) {
          throw new Error('Unable to read the recorded audio.');
        }
        formData.append('file', await audioResponse.blob(), 'speaking.webm');
      } else {
        formData.append('file', {
          uri: audioUri,
          name: 'speaking.m4a',
          type: 'audio/m4a',
        } as unknown as Blob);
      }
      formData.append('prompt_question', question.trim());

      const response = await axios.post<SpeakingApiResponse>(
        `${speakingApiUrl.replace(/\/+$/, '')}/api/evaluate-speaking`,
        formData,
        {
          timeout: 120000,
        }
      );

      if (!response.data.evaluation) {
        throw new Error('The Speaking API response did not include evaluation results.');
      }

      setTranscript(response.data.transcript || '');
      setEvaluation(response.data.evaluation);
    } catch (err: unknown) {
      const message = isAxiosError<{ error?: string }>(err)
        ? err.response?.data?.error ??
          (err.response
            ? `Speaking API returned HTTP ${err.response.status}.`
            : err.code === 'ECONNABORTED'
              ? 'The Speaking API request timed out. Please try again.'
              : err.request
                ? 'Cannot connect to Speaking API. Please check the server or IP address.'
                : 'Cannot send the recorded audio. Please try again.')
        : err instanceof Error
          ? err.message
          : 'An error occurred while scoring. Please try again.';
      setError(message);
      console.error('Error when evaluating:', err);
    } finally {
      setLoading(false);
    }
  };

  const scoreEntries = getScoreEntries(evaluation?.criteria_scores);
  const feedbackEntries = getFeedbackEntries(evaluation?.feedback);
  const playbackProgress =
    playerStatus.duration > 0
      ? Math.max(0, Math.min(playerStatus.currentTime / playerStatus.duration, 1))
      : 0;

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]}>
      <ScrollView
        style={{ backgroundColor: theme.background }}
        contentContainerStyle={styles.scrollContainer}
      >
        <View style={[
          styles.shell,
          { backgroundColor: theme.backgroundElement, borderColor: theme.border },
        ]}>
          {/* HERO HEADER */}
          <View style={styles.hero}>
            <View style={styles.heroTextContainer}>
              <Text style={styles.eyebrow}>IELTS SPEAKING</Text>
              <Text style={styles.title}>Practice Speaking with AI</Text>
              <Text style={styles.subtitle}>
                Typing the question, recording your response, and receiving detailed feedback based on the IELTS speaking criteria.
              </Text>
            </View>
            <View style={styles.heroBadge}>
              <Text style={styles.heroEmoji}>🎙️</Text>
            </View>
          </View>

          {/* MAIN CONTENT */}
          <View style={styles.content}>
            <Text style={[styles.label, { color: theme.text }]}>Practice Question</Text>
            <TextInput
              value={question}
              onChangeText={setQuestion}
              placeholder="Typing the question, recording your response, and receiving detailed feedback based on the IELTS speaking criteria."
              placeholderTextColor="#94A3B8"
              multiline
              numberOfLines={3}
              editable={!isRecording && !loading}
              style={[
                styles.questionInput,
                { backgroundColor: theme.input, borderColor: theme.border, color: theme.text },
              ]}
            />
            <Text style={[styles.hint, { color: theme.textSecondary }]}>
              Example: Describe a skill you would like to learn.
            </Text>

            {/* RECORDER CARD */}
            <View style={[
              styles.recorderCard,
              { backgroundColor: theme.input, borderColor: theme.border },
            ]}>
              <View style={styles.statusRow}>
                <View
                  style={[
                    styles.statusDot,
                    { backgroundColor: isRecording ? '#EF4444' : '#22C55E' },
                  ]}
                />
                <Text style={[styles.statusText, { color: theme.text }]}>
                  {isRecording ? 'Recording...' : 'Ready to record'}
                </Text>
              </View>

              <Text style={[styles.currentQuestion, { color: theme.textSecondary }]}>
                <Text style={[styles.boldText, { color: theme.text }]}>Question: </Text>
                {question || 'No question provided yet.'}
              </Text>

              {!isRecording ? (
                <TouchableOpacity
                  onPress={startRecording}
                  disabled={!question.trim() || loading}
                  activeOpacity={0.85}
                  style={[
                    styles.primaryButton,
                    (!question.trim() || loading) && styles.buttonDisabled,
                  ]}
                >
                  <Text style={styles.primaryButtonText}>● Start Recording</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  onPress={stopRecording}
                  activeOpacity={0.85}
                  style={styles.stopButton}
                >
                  <Text style={styles.primaryButtonText}>■ Stop Recording</Text>
                </TouchableOpacity>
              )}
            </View>

            {/* AUDIO PLAYBACK & SUBMIT CARD */}
            {audioUri !== '' && (
              <View style={[
                styles.audioCard,
                { backgroundColor: theme.input, borderColor: theme.border },
              ]}>
                <View style={styles.audioHeader}>
                  <Text style={[styles.audioTitle, { color: theme.text }]}>Your Recording</Text>
                  <Text style={[styles.audioHint, { color: theme.textSecondary }]}>Listen again before submitting</Text>
                </View>

                <TouchableOpacity
                  onPress={handlePlayPause}
                  disabled={!playerStatus.isLoaded}
                  activeOpacity={0.8}
                  style={[
                    styles.playButton,
                    { backgroundColor: theme.backgroundSelected, borderColor: theme.border },
                    !playerStatus.isLoaded && styles.buttonDisabled,
                  ]}
                >
                  <Text style={[styles.playButtonText, { color: theme.text }]}>
                    {!playerStatus.isLoaded
                      ? 'Preparing recording...'
                      : playerStatus.playing
                        ? '⏸ Pause'
                        : '▶️ Play recording'}
                  </Text>
                </TouchableOpacity>

                <View style={styles.progressSection}>
                  <Pressable
                    accessibilityRole="adjustable"
                    accessibilityLabel="Audio playback progress"
                    disabled={!playerStatus.isLoaded || playerStatus.duration <= 0}
                    onLayout={(event) =>
                      setProgressWidth(event.nativeEvent.layout.width)
                    }
                    onPress={handleSeek}
                    style={styles.progressTouchTarget}
                  >
                    <View style={styles.progressTrack}>
                      <View
                        style={[
                          styles.progressFill,
                          { width: `${playbackProgress * 100}%` },
                        ]}
                      />
                    </View>
                  </Pressable>
                  <View style={styles.playbackTimes}>
                    <Text style={[styles.playbackTime, { color: theme.textSecondary }]}>
                      {formatTime(playerStatus.currentTime)}
                    </Text>
                    <Text style={[styles.playbackTime, { color: theme.textSecondary }]}>
                      {formatTime(playerStatus.duration)}
                    </Text>
                  </View>
                </View>

                <TouchableOpacity
                  onPress={handleEvaluate}
                  disabled={loading}
                  activeOpacity={0.85}
                  style={[
                    styles.evaluateButton,
                    loading && styles.buttonDisabled,
                  ]}
                >
                  {loading ? (
                    <View style={styles.loadingRow}>
                      <ActivityIndicator color="#FFFFFF" />
                      <Text style={styles.evaluateButtonText}>Scoring...</Text>
                    </View>
                  ) : (
                    <Text style={styles.evaluateButtonText}>Score</Text>
                  )}
                </TouchableOpacity>
              </View>
            )}

            {error !== '' && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            {transcript !== '' && (
              <View style={[
                styles.resultCard,
                { backgroundColor: theme.backgroundElement, borderColor: theme.border },
              ]}>
                <Text style={styles.resultLabel}>TRANSCRIPT</Text>
                <Text style={[styles.transcript, { color: theme.text }]}>{transcript}</Text>
              </View>
            )}

            {evaluation && (
              <View style={[
                styles.evaluationCard,
                { backgroundColor: theme.backgroundElement, borderColor: theme.border },
              ]}>
                <View style={styles.evaluationHeader}>
                  <View style={styles.evaluationHeaderLeft}>
                    <Text style={styles.resultLabel}>AI EVALUATION</Text>
                    <Text style={[styles.resultTitle, { color: theme.text }]}>Speaking Evaluation</Text>
                  </View>
                  {typeof evaluation.overall_band === 'number' &&
                    Number.isFinite(evaluation.overall_band) && (
                      <View style={styles.overallBand}>
                        <Text style={styles.overallBandLabel}>OVERALL</Text>
                        <Text style={styles.overallBandValue}>
                          {evaluation.overall_band.toFixed(1)}
                        </Text>
                        <Text style={styles.overallBandOutOf}>out of 9</Text>
                      </View>
                    )}
                </View>

                {scoreEntries.length > 0 && (
                  <View style={styles.scoreGrid}>
                    {scoreEntries.map(([criterion, score]) => (
                      <View
                        key={criterion}
                        style={[
                          styles.scoreItem,
                          { backgroundColor: theme.input, borderColor: theme.border },
                        ]}
                      >
                        <Text style={[styles.scoreName, { color: theme.textSecondary }]}>
                          {criterionLabels[criterion] || criterion}
                        </Text>
                        <Text style={[styles.scoreValue, { color: theme.text }]}>{score.toFixed(1)}</Text>
                        <Text style={[styles.scoreOutOf, { color: theme.textSecondary }]}>out of 9</Text>
                      </View>
                    ))}
                  </View>
                )}

                {feedbackEntries.length > 0 && (
                  <View style={styles.feedbackSection}>
                    <Text style={[styles.sectionTitle, { color: theme.text }]}>Examiner Feedback</Text>
                    <View style={styles.feedbackList}>
                      {feedbackEntries.map(([criterion, text]) => (
                        <View
                          key={criterion}
                          style={[
                            styles.feedbackItem,
                            { backgroundColor: theme.input, borderColor: theme.border },
                          ]}
                        >
                          <Text style={styles.feedbackCriterion}>{criterion}</Text>
                          <Text style={[styles.feedbackBody, { color: theme.textSecondary }]}>{text}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                )}
              </View>
            )}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
                    safeArea: {
                    flex: 1,
                    backgroundColor: '#F1F5F9',
                    },
                    scrollContainer: {
                    padding: 16,
                    flexGrow: 1,
                    },
                    shell: {
                    backgroundColor: '#FFFFFF',
                    borderRadius: 20,
                    overflow: 'hidden',
                    borderWidth: 1,
                    borderColor: '#E2E8F0',
                    shadowColor: '#000',
                    shadowOpacity: 0.05,
                    shadowRadius: 8,
                    elevation: 2,
                    },
                    hero: {
                    backgroundColor: '#1E293B',
                    padding: 20,
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 12,
                    },
                    heroTextContainer: {
                    flex: 1,
                    },
                    eyebrow: {
                    fontSize: 11,
                    fontWeight: '800',
                    color: '#38BDF8',
                    letterSpacing: 1,
                    marginBottom: 4,
                    },
                    title: {
                    fontSize: 22,
                    fontWeight: '900',
                    color: '#FFFFFF',
                    marginBottom: 6,
                    },
                    subtitle: {
                    fontSize: 13,
                    color: '#CBD5E1',
                    lineHeight: 19,
                    },
                    heroBadge: {
                    width: 48,
                    height: 48,
                    borderRadius: 24,
                    backgroundColor: 'rgba(255, 255, 255, 0.1)',
                    justifyContent: 'center',
                    alignItems: 'center',
                    },
                    heroEmoji: {
                    fontSize: 24,
                    },
                    content: {
                    padding: 18,
                    gap: 12,
                    },
                    label: {
                    fontSize: 14,
                    fontWeight: '700',
                    color: '#1E293B',
                    },
                    questionInput: {
                    borderWidth: 1.5,
                    borderColor: '#CBD5E1',
                    borderRadius: 12,
                    padding: 12,
                    fontSize: 15,
                    color: '#0F172A',
                    backgroundColor: '#F8FAFC',
                    minHeight: 80,
                    textAlignVertical: 'top',
                    },
                    hint: {
                    fontSize: 12,
                    color: '#64748B',
                    marginBottom: 6,
                    },
                    recorderCard: {
                    backgroundColor: '#F8FAFC',
                    padding: 16,
                    borderRadius: 14,
                    borderWidth: 1,
                    borderColor: '#E2E8F0',
                    gap: 12,
                    },
                    statusRow: {
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 8,
                    },
                    statusDot: {
                    width: 10,
                    height: 10,
                    borderRadius: 5,
                    },
                    statusText: {
                    fontSize: 14,
                    fontWeight: '700',
                    color: '#334155',
                    },
                    currentQuestion: {
                    fontSize: 14,
                    color: '#475569',
                    lineHeight: 20,
                    },
                    boldText: {
                    fontWeight: '700',
                    color: '#0F172A',
                    },
                    primaryButton: {
                    backgroundColor: '#2563EB',
                    paddingVertical: 14,
                    borderRadius: 10,
                    alignItems: 'center',
                    },
                    stopButton: {
                    backgroundColor: '#DC2626',
                    paddingVertical: 14,
                    borderRadius: 10,
                    alignItems: 'center',
                    },
                    buttonDisabled: {
                    opacity: 0.55,
                    },
                    primaryButtonText: {
                    color: '#FFFFFF',
                    fontSize: 15,
                    fontWeight: '800',
                    },
                    audioCard: {
                    backgroundColor: '#F8FAFC',
                    padding: 16,
                    borderRadius: 14,
                    borderWidth: 1,
                    borderColor: '#E2E8F0',
                    gap: 12,
                    },
                    audioHeader: {
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    },
                    audioTitle: {
                    fontSize: 15,
                    fontWeight: '800',
                    color: '#0F172A',
                    },
                    audioHint: {
                    fontSize: 12,
                    color: '#64748B',
                    },
                    playButton: {
                    backgroundColor: '#E0E7FF',
                    paddingVertical: 12,
                    borderRadius: 10,
                    alignItems: 'center',
                    borderWidth: 1,
                    borderColor: '#C7D2FE',
                    },
                    playButtonText: {
                    color: '#3730A3',
                    fontSize: 14,
                    fontWeight: '700',
                    },
                    progressSection: {
                    gap: 4,
                    },
                    progressTouchTarget: {
                    height: 24,
                    justifyContent: 'center',
                    },
                    progressTrack: {
                    height: 5,
                    borderRadius: 3,
                    backgroundColor: '#CBD5E1',
                    overflow: 'hidden',
                    },
                    progressFill: {
                    height: '100%',
                    borderRadius: 3,
                    backgroundColor: '#4F46E5',
                    },
                    playbackTimes: {
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    },
                    playbackTime: {
                    fontSize: 12,
                    color: '#64748B',
                    fontVariant: ['tabular-nums'],
                    },
                    evaluateButton: {
                    backgroundColor: '#059669',
                    paddingVertical: 14,
                    borderRadius: 10,
                    alignItems: 'center',
                    },
                    loadingRow: {
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 8,
                    },
                    evaluateButtonText: {
                    color: '#FFFFFF',
                    fontSize: 15,
                    fontWeight: '800',
                    },
                    errorBox: {
                    backgroundColor: '#FEF2F2',
                    borderWidth: 1,
                    borderColor: '#FECACA',
                    padding: 12,
                    borderRadius: 10,
                    },
                    errorText: {
                    color: '#DC2626',
                    fontSize: 14,
                    fontWeight: '600',
                    },
                    resultCard: {
                    backgroundColor: '#F8FAFC',
                    padding: 16,
                    borderRadius: 14,
                    borderWidth: 1,
                    borderColor: '#E2E8F0',
                    gap: 6,
                    },
                    resultLabel: {
                    fontSize: 11,
                    fontWeight: '800',
                    color: '#4F46E5',
                    letterSpacing: 0.8,
                    },
                    transcript: {
                    fontSize: 15,
                    fontStyle: 'italic',
                    color: '#334155',
                    lineHeight: 22,
                    },
                    evaluationCard: {
                    backgroundColor: '#F8FAFC',
                    padding: 16,
                    borderRadius: 16,
                    borderWidth: 1,
                    borderColor: '#CBD5E1',
                    gap: 16,
                    },
                    evaluationHeader: {
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 12,
                    },
                    evaluationHeaderLeft: {
                    flex: 1,
                    },
                    resultTitle: {
                    fontSize: 19,
                    fontWeight: '900',
                    color: '#0F172A',
                    marginTop: 2,
                    },
                    overallBand: {
                    backgroundColor: '#EEF2FF',
                    borderWidth: 1.5,
                    borderColor: '#818CF8',
                    paddingHorizontal: 14,
                    paddingVertical: 10,
                    borderRadius: 12,
                    alignItems: 'center',
                    },
                    overallBandLabel: {
                    fontSize: 9,
                    fontWeight: '800',
                    color: '#4338CA',
                    },
                    overallBandValue: {
                    fontSize: 26,
                    fontWeight: '900',
                    color: '#312E81',
                    },
                    overallBandOutOf: {
                    fontSize: 10,
                    color: '#6366F1',
                    fontWeight: '700',
                    },
                    scoreGrid: {
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    gap: 10,
                    },
                    scoreItem: {
                    width: '48%',
                    backgroundColor: '#FFFFFF',
                    padding: 12,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: '#E2E8F0',
                    justifyContent: 'space-between',
                    gap: 6,
                    },
                    scoreName: {
                    fontSize: 12,
                    fontWeight: '700',
                    color: '#475569',
                    },
                    scoreValue: {
                    fontSize: 20,
                    fontWeight: '900',
                    color: '#0F172A',
                    },
                    scoreOutOf: {
                    fontSize: 12,
                    fontWeight: '600',
                    color: '#64748B',
                    },
                    feedbackSection: {
                    gap: 10,
                    },
                    sectionTitle: {
                    fontSize: 16,
                    fontWeight: '800',
                    color: '#0F172A',
                    },
                    feedbackList: {
                    gap: 10,
                    },
                    feedbackItem: {
                    backgroundColor: '#FFFFFF',
                    padding: 14,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: '#E2E8F0',
                    gap: 4,
                    },
                    feedbackCriterion: {
                    fontSize: 13,
                    fontWeight: '800',
                    color: '#4F46E5',
                    },
                    feedbackBody: {
                    fontSize: 14,
                    color: '#334155',
                    lineHeight: 20,
                    },
});