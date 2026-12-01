// Per-user key-value storage on Firestore (official SDK).
// Each signed-in user's data lives at users/{uid}/kv/{key} and is only
// readable/writable by that user (see firestore.rules).
//
// getOrMigrate() also checks the old shared collection `debt_tracker/{key}`
// so the original owner can pull their existing data into their own account.
// The rules only allow that read for the verified owner email, so for every
// other user it silently falls through to "not found".
import { doc, getDoc, setDoc, deleteDoc } from "firebase/firestore";
import { auth, db } from "./firebase.js";

function userDoc(key) {
  const u = auth.currentUser;
  if (!u) throw new Error("Нэвтрээгүй байна");
  return doc(db, "users", u.uid, "kv", key);
}

function notFound(key) {
  const err = new Error(`Key not found: ${key}`);
  err.code = "kv/not-found";
  return err;
}

export const storage = {
  async get(key) {
    const snap = await getDoc(userDoc(key));
    if (!snap.exists() || typeof snap.data().value !== "string") throw notFound(key);
    return { key, value: snap.data().value };
  },

  async set(key, value) {
    await setDoc(userDoc(key), { value, updatedAt: Date.now() });
    return { key, value };
  },

  async delete(key) {
    await deleteDoc(userDoc(key));
    return { key, deleted: true };
  },

  async getOrMigrate(key) {
    try {
      return await storage.get(key);
    } catch (e) {
      if (e.code !== "kv/not-found") throw e;
    }
    if (auth.currentUser && auth.currentUser.emailVerified) {
      try {
        const legacy = await getDoc(doc(db, "debt_tracker", key));
        if (legacy.exists() && typeof legacy.data().value === "string") {
          return { key, value: legacy.data().value };
        }
      } catch (e) {
        // permission-denied for everyone except the original owner: expected
      }
    }
    throw notFound(key);
  },

  // Reads the old shared documents (pre-accounts). Rules only allow the verified owner email.
  async readLegacy(keys) {
    const found = {};
    let denied = false;
    for (const key of keys) {
      try {
        const snap = await getDoc(doc(db, "debt_tracker", key));
        if (snap.exists() && typeof snap.data().value === "string") found[key] = snap.data().value;
      } catch (e) {
        if (e && e.code === "permission-denied") denied = true;
      }
    }
    return { found, denied };
  },
};
