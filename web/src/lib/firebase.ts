import { initializeApp } from 'firebase/app';
import {
  getAuth,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  ConfirmationResult,
  UserCredential,
} from 'firebase/auth';

// RoadSOS Firebase config
// Ensure these variables are set in your .env if they are not already.
// For the sake of this surgical swap, we rely on standard Vite env vars.
const firebaseConfig = {
  apiKey: "AIzaSyAyCWZJA3Cc_rfJsh5vlp6pzRTDnncFrZA",
  authDomain: "roadsos-2c252.firebaseapp.com",
  projectId: "roadsos-2c252",
  storageBucket: "roadsos-2c252.firebasestorage.app",
  messagingSenderId: "1069851209286",
  appId: "1:1069851209286:web:2378410908fe3ac3f72447",
  measurementId: "G-NFKSRZYR4Q"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
auth.useDeviceLanguage();

let recaptchaVerifier: RecaptchaVerifier | null = null;

export const initializeFirebasePhoneAuth = () => {
  if (!recaptchaVerifier) {
    recaptchaVerifier = new RecaptchaVerifier(auth, 'recaptcha-container', {
      size: 'invisible',
      callback: () => {
        // reCAPTCHA solved, allow signInWithPhoneNumber.
      },
    });
  }
};

export const sendOTPWithFirebase = async (phoneNumber: string): Promise<ConfirmationResult> => {
  initializeFirebasePhoneAuth();
  if (!recaptchaVerifier) throw new Error('RecaptchaVerifier not initialized');
  
  return await signInWithPhoneNumber(auth, phoneNumber, recaptchaVerifier);
};

export const verifyOTPWithFirebase = async (
  confirmationResult: ConfirmationResult,
  code: string
): Promise<UserCredential> => {
  return await confirmationResult.confirm(code);
};
