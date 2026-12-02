import * as Crypto from 'expo-crypto';
import { doc, setDoc } from 'firebase/firestore';
import { db } from '../../firebaseConfig';

const OTP_API_URL = 'http://hoanganh.cloud:5003/api/send-otp';
const OTP_EXPIRATION_MS = 5 * 60 * 1000;

export async function sendVerificationOtp(uid: string, email: string) {
  const randomBytes = await Crypto.getRandomBytesAsync(4);
  const randomValue = randomBytes.reduce((value, byte) => value * 256 + byte, 0);
  const otp = String(randomValue % 1_000_000).padStart(6, '0');
  const expiresAt = Date.now() + OTP_EXPIRATION_MS;

  await setDoc(doc(db, 'otp_verifications', uid), { otp, expiresAt });

  const response = await fetch(OTP_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, otp }),
  });

  if (!response.ok) {
    let message = `Unable to send OTP email (HTTP ${response.status}).`;
    try {
      const body: unknown = await response.json();
      if (
        typeof body === 'object' &&
        body !== null &&
        'error' in body &&
        typeof body.error === 'string'
      ) {
        message = body.error;
      }
    } catch {
      // Keep the HTTP error when the server does not return JSON.
    }
    throw new Error(message);
  }
}
