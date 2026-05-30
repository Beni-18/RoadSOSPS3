import { initializeApp } from 'firebase/app';
import { getAuth, signInWithPhoneNumber, ConfirmationResult, UserCredential } from 'firebase/auth';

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

// We export the app so the Recaptcha modal can use it
export { app };

export const initializeFirebasePhoneAuth = () => {
  // Mobile uses FirebaseRecaptchaVerifierModal inside the component tree
};

export const sendOTPWithFirebase = async (
  phoneNumber: string,
  recaptchaVerifier: any
): Promise<ConfirmationResult> => {
  if (!recaptchaVerifier) throw new Error('RecaptchaVerifier is required for mobile');
  
  return await signInWithPhoneNumber(auth, phoneNumber, recaptchaVerifier);
};

export const verifyOTPWithFirebase = async (
  confirmationResult: ConfirmationResult,
  code: string
): Promise<UserCredential> => {
  return await confirmationResult.confirm(code);
};
