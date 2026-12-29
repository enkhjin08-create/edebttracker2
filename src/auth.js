import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
  signOut,
  onAuthStateChanged,
  reload,
} from "firebase/auth";
import { auth } from "./firebase.js";

function snapshot(u) {
  return u ? { uid: u.uid, email: u.email, emailVerified: u.emailVerified, createdAt: u.metadata && u.metadata.creationTime ? Date.parse(u.metadata.creationTime) : null } : null;
}

export function watchUser(cb) {
  return onAuthStateChanged(auth, (u) => cb(snapshot(u)));
}

export async function signIn(email, password) {
  const cred = await signInWithEmailAndPassword(auth, email, password);
  return snapshot(cred.user);
}

export async function signUp(email, password) {
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  try {
    await sendEmailVerification(cred.user);
  } catch (e) {
    // verification email is best-effort; account is already created
  }
  return snapshot(cred.user);
}

export function resetPassword(email) {
  return sendPasswordResetEmail(auth, email);
}

export function signOutUser() {
  return signOut(auth);
}

export async function resendVerification() {
  if (auth.currentUser) await sendEmailVerification(auth.currentUser);
}

// Re-reads the user from Firebase (e.g. after they clicked the verification link)
export async function refreshUser() {
  if (!auth.currentUser) return null;
  await reload(auth.currentUser);
  // force a fresh ID token so Firestore rules see email_verified
  await auth.currentUser.getIdToken(true);
  return snapshot(auth.currentUser);
}

export function authErrorMessage(e) {
  switch (e && e.code) {
    case "auth/invalid-email":
      return "Имэйл хаяг буруу байна.";
    case "auth/missing-password":
    case "auth/weak-password":
      return "Нууц үг дор хаяж 6 тэмдэгт байх ёстой.";
    case "auth/email-already-in-use":
      return "Энэ имэйлээр бүртгэл аль хэдийн үүссэн байна. Нэвтэрнэ үү.";
    case "auth/user-not-found":
    case "auth/wrong-password":
    case "auth/invalid-credential":
    case "auth/invalid-login-credentials":
      return "Имэйл эсвэл нууц үг буруу байна.";
    case "auth/too-many-requests":
      return "Хэт олон оролдлого хийсэн байна. Түр хүлээгээд дахин оролдоорой.";
    case "auth/network-request-failed":
      return "Сүлжээний алдаа. Интернэт холболтоо шалгаарай.";
    case "auth/operation-not-allowed":
      return "Имэйл нэвтрэлт идэвхжээгүй байна (Firebase Console → Authentication → Sign-in method).";
    default:
      return "Алдаа гарлаа: " + ((e && (e.code || e.message)) || "тодорхойгүй");
  }
}
