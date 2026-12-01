// Firebase web config. These values are public by design (they identify the
// project, they don't grant access) — access is enforced by Auth + Firestore rules.
// Override with VITE_FIREBASE_* env vars in Netlify if you ever move projects.
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID || "debttracker-d7a6d";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyAdHXemW60SZjJYjcnI_ELLRhzoqEe6kWw",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || `${projectId}.firebaseapp.com`,
  projectId,
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
