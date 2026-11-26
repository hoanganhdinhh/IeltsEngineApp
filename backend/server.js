require('dotenv').config();
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const { OpenAI } = require('openai');
const ffmpeg = require('fluent-ffmpeg');
const ffmpegPath = require('ffmpeg-static');

// Trỏ đường dẫn ffmpeg tới gói ffmpeg-static đã cài
ffmpeg.setFfmpegPath(ffmpegPath);

const app = express();
app.use(cors());
app.use(express.json());

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// Cấu hình lưu tạm file âm thanh gửi từ React Native
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = './uploads';
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir);
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    cb(null, `audio_${Date.now()}${path.extname(file.originalname) || '.m4a'}`);
  },
});
const upload = multer({ storage });

// Hàm chuyển đổi file âm thanh (.m4a/.mp3) sang chuẩn .wav (16kHz, mono) cho OpenAI Audio
const convertToWav = (inputPath, outputPath) => {
  return new Promise((resolve, reject) => {
    ffmpeg(inputPath)
      .audioFrequency(16000)
      .audioChannels(1)
      .toFormat('wav')
      .on('end', () => resolve(outputPath))
      .on('error', (err) => reject(err))
      .save(outputPath);
  });
};

// ====================================================
// 1. API CHẤM ĐIỂM IELTS WRITING (TASK 1 & TASK 2)
// ====================================================
app.post('/api/grade-writing', async (req, res) => {
  try {
    const { taskType, prompt, essay } = req.body;

    if (!prompt || !essay) {
      return res.status(400).json({ error: 'Thiếu đề bài hoặc bài làm.' });
    }

    const taskCriteria = taskType === 'Task 1' ? 'Task Achievement' : 'Task Response';

    const systemInstruction = `
      Bạn là giám khảo chấm thi IELTS Writing quốc tế.
      Hãy chấm bài IELTS Writing ${taskType || 'Task 2'} dựa trên 4 tiêu chí chính thức: ${taskCriteria}, Coherence & Cohesion, Lexical Resource, và Grammatical Range & Accuracy (thang điểm 0.0 - 9.0, làm tròn 0.5).
      Bắt buộc trả về kết quả dưới dạng JSON hợp lệ với đúng các key sau:
      {
        "overall_band": number,
        "task_response_band": number,
        "coherence_band": number,
        "lexical_band": number,
        "grammar_band": number,
        "detailed_feedback": "Nhận xét chi tiết bằng tiếng Việt: điểm mạnh, lỗi ngữ pháp/từ vựng cụ thể và gợi ý viết lại câu để nâng band."
      }
    `;

    const completion = await openai.chat.completions.create({
      model: 'gpt-4o',
      messages: [
        { role: 'system', content: systemInstruction },
        { role: 'user', content: `Loại bài: ${taskType}\nĐề bài: ${prompt}\n\nBài làm của thí sinh:\n${essay}` },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.3,
    });

    const resultJson = JSON.parse(completion.choices[0].message.content);
    res.json(resultJson);
  } catch (error) {
    console.error('Lỗi chấm Writing:', error);
    res.status(500).json({ error: 'Lỗi server khi chấm bài Writing.' });
  }
});

// ====================================================
// 2. API CHẤM ĐIỂM IELTS SPEAKING (NGHE TRỰC TIẾP AUDIO)
// ====================================================
app.post('/api/grade-speaking', upload.single('audio'), async (req, res) => {
  const rawAudioPath = req.file ? req.file.path : null;
  const wavAudioPath = rawAudioPath ? `${rawAudioPath}.wav` : null;

  try {
    const { part, question } = req.body;

    if (!rawAudioPath || !question) {
      return res.status(400).json({ error: 'Thiếu file ghi âm hoặc câu hỏi.' });
    }

    // Bước 1: Chuyển file .m4a sang .wav và mã hóa Base64
    await convertToWav(rawAudioPath, wavAudioPath);
    const audioBase64 = fs.readFileSync(wavAudioPath).toString('base64');

    // Bước 2: Gửi trực tiếp âm thanh cho gpt-4o-audio-preview chấm điểm
    const response = await openai.chat.completions.create({
      model: 'gpt-4o-audio-preview',
      modalities: ['text'],
      messages: [
        {
          role: 'system',
          content: `Bạn là giám khảo chấm thi IELTS Speaking quốc tế. Hãy lắng nghe trực tiếp giọng nói của thí sinh trong file âm thanh và chấm điểm theo 4 tiêu chí chính thức của IELTS (thang 0.0 - 9.0, làm tròn 0.5):
          1. Fluency & Coherence (Độ trôi chảy, tốc độ nói, sự ngập ngừng)
          2. Lexical Resource (Vốn từ vựng, collocations)
          3. Grammatical Range & Accuracy (Cấu trúc ngữ pháp)
          4. Pronunciation (Phát âm âm cuối, trọng âm từ, ngữ điệu câu)

          Bắt buộc chỉ trả về duy nhất một chuỗi JSON hợp lệ (không dùng markdown \`\`\`json) theo đúng cấu trúc:
          {
            "transcript": "Chép lại chính xác nguyên văn những gì thí sinh đã nói bằng tiếng Anh",
            "overall_band": 6.5,
            "fluency_band": 6.5,
            "lexical_band": 6.5,
            "grammar_band": 6.0,
            "pronunciation_band": 6.5,
            "feedback": "Nhận xét chi tiết bằng tiếng Việt về phát âm (chỉ rõ từ nào phát âm chưa chuẩn), độ trôi chảy, lỗi ngữ pháp/từ vựng và gợi ý câu trả lời mẫu tự nhiên hơn."
          }`,
        },
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: `Phần thi: ${part || 'Part 2'}\nCâu hỏi giám khảo: "${question}"\nHãy nghe đoạn ghi âm đính kèm và chấm điểm chi tiết.`,
            },
            {
              type: 'input_audio',
              input_audio: {
                data: audioBase64,
                format: 'wav',
              },
            },
          ],
        },
      ],
      temperature: 0.3,
    });

    // Làm sạch chuỗi JSON trả về
    const rawContent = response.choices[0].message.content
      .replace(/```json/g, '')
      .replace(/```/g, '')
      .trim();

    const resultJson = JSON.parse(rawContent);
    res.json(resultJson);
  } catch (error) {
    console.error('Lỗi chấm Speaking Audio:', error);
    res.status(500).json({ error: 'Lỗi khi phân tích giọng nói bằng OpenAI Audio.' });
  } finally {
    // Xóa các file âm thanh tạm sau khi xử lý xong
    if (rawAudioPath && fs.existsSync(rawAudioPath)) fs.unlinkSync(rawAudioPath);
    if (wavAudioPath && fs.existsSync(wavAudioPath)) fs.unlinkSync(wavAudioPath);
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server IELTS AI đang chạy tại cổng ${PORT}`);
});
