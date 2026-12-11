/**
 * requestService.js
 * -----------------
 * Encapsulates all Firestore operations for the LightSafe peer-to-peer flow.
 *
 * Firestore schema:
 *   /requests/{requestId}            — pad/help request document
 *   /requests/{requestId}/messages   — ephemeral chat subcollection
 */

import {
  collection,
  doc,
  addDoc,
  getDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  orderBy,
  serverTimestamp,
  getDocs,
} from "firebase/firestore";
import { db, getUID } from "./firebase";

const DEFAULT_COORDS = { latitude: 6.9271, longitude: 79.8612 };

function normalizeCoords(coords) {
  if (
    coords &&
    typeof coords.latitude === "number" &&
    typeof coords.longitude === "number" &&
    !Number.isNaN(coords.latitude) &&
    !Number.isNaN(coords.longitude)
  ) {
    return {
      latitude: coords.latitude,
      longitude: coords.longitude,
    };
  }
  return DEFAULT_COORDS;
}

// ---------------------------------------------------------------------------
// REQUESTER — create, widen radius & listen to own request
// ---------------------------------------------------------------------------

/**
 * Creates a new help request document in Firestore.
 * @param {string} type - e.g. "Sanitary pad" | "Pain relief" | "Washroom access"
 * @param {{ latitude: number, longitude: number } | null} coords
 * @param {number} radiusKm
 * @returns {Promise<string>} The new document ID (requestId)
 */
export async function createRequest(type, coords, radiusKm = 1) {
  if (!db) {
    console.log("[requestService] Offline mode: createRequest simulated");
    return "demo_request_" + Date.now();
  }
  const safeLocation = normalizeCoords(coords);
  const docRef = await addDoc(collection(db, "requests"), {
    type,
    status: "pending",
    radiusKm,
    requesterId: getUID(),
    requesterName: "Sister in Need",
    requesterCompleted: false,
    helperCompleted: false,
    createdAt: serverTimestamp(),
    location: safeLocation,
  });
  return docRef.id;
}

/**
 * Updates the search radius of an existing pending request.
 * @param {string} requestId
 * @param {number} radiusKm
 */
export async function updateRequestRadius(requestId, radiusKm) {
  if (!db || !requestId || requestId.startsWith("demo_")) return;
  try {
    await updateDoc(doc(db, "requests", requestId), { radiusKm });
  } catch (err) {
    console.warn("updateRequestRadius notice:", err.message);
  }
}

/**
 * Attaches a real-time listener to a single request document.
 * @param {string} requestId
 * @param {(data: object | null) => void} callback
 * @returns {() => void} Unsubscribe function
 */
export function listenToRequest(requestId, callback) {
  if (!db || !requestId || requestId.startsWith("demo_")) {
    return () => {};
  }
  const docRef = doc(db, "requests", requestId);
  return onSnapshot(
    docRef,
    (snap) => {
      callback(snap.exists() ? { id: snap.id, ...snap.data() } : null);
    },
    (err) => {
      console.warn("listenToRequest error:", err.message);
    }
  );
}

// ---------------------------------------------------------------------------
// HELPER — listen for incoming requests and accept one
// ---------------------------------------------------------------------------

/**
 * Listens for all pending requests in real-time (helper side).
 * @param {(requests: object[]) => void} callback
 * @returns {() => void} Unsubscribe function
 */
export function listenToPendingRequests(callback) {
  if (!db) {
    callback([]);
    return () => {};
  }
  const q = query(
    collection(db, "requests"),
    where("status", "==", "pending")
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const docs = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      callback(docs);
    },
    (err) => {
      console.warn("listenToPendingRequests error:", err.message);
    }
  );
}

/**
 * Atomically marks a request as accepted by this helper.
 * @param {string} requestId
 * @param {{ latitude: number, longitude: number } | null} helperCoords
 * @returns {Promise<void>}
 */
export async function acceptRequest(requestId, helperCoords = null) {
  if (!db || !requestId || requestId.startsWith("demo_")) return;
  const helperId = getUID();
  const payload = {
    status: "accepted",
    helperId,
    helperName: "Sister Volunteer",
    helperCompleted: false,
  };
  if (
    helperCoords &&
    typeof helperCoords.latitude === "number" &&
    typeof helperCoords.longitude === "number"
  ) {
    payload.helperLocation = {
      latitude: helperCoords.latitude,
      longitude: helperCoords.longitude,
    };
  }
  await updateDoc(doc(db, "requests", requestId), payload);
}

// ---------------------------------------------------------------------------
// TWO-SIDED COMPLETION & CANCELLATION
// ---------------------------------------------------------------------------

export async function markRequesterCompleted(requestId) {
  if (!db || !requestId || requestId.startsWith("demo_")) {
    return { bothCompleted: true };
  }
  const docRef = doc(db, "requests", requestId);
  const snap = await getDoc(docRef);
  if (!snap.exists()) return { bothCompleted: false };

  const data = snap.data();
  const bothCompleted = !!data.helperCompleted;

  await updateDoc(docRef, {
    requesterCompleted: true,
    ...(bothCompleted ? { status: "completed" } : {}),
  });

  return { bothCompleted };
}

export async function markHelperCompleted(requestId) {
  if (!db || !requestId || requestId.startsWith("demo_")) {
    return { bothCompleted: true };
  }
  const docRef = doc(db, "requests", requestId);
  const snap = await getDoc(docRef);
  if (!snap.exists()) return { bothCompleted: false };

  const data = snap.data();
  const bothCompleted = !!data.requesterCompleted;

  await updateDoc(docRef, {
    helperCompleted: true,
    ...(bothCompleted ? { status: "completed" } : {}),
  });

  return { bothCompleted };
}

export async function cancelRequest(requestId, cancelledBy) {
  if (!db || !requestId || requestId.startsWith("demo_")) return;
  try {
    const docRef = doc(db, "requests", requestId);
    if (cancelledBy === "helper") {
      await updateDoc(docRef, {
        status: "pending",
        helperId: null,
        helperName: null,
        helperCompleted: false,
      });
    } else {
      await updateDoc(docRef, {
        status: "cancelled",
        cancelledBy: "requester",
      });
    }
  } catch (err) {
    console.warn("cancelRequest notice:", err.message);
  }
}

// ---------------------------------------------------------------------------
// CHAT — send and receive messages
// ---------------------------------------------------------------------------

export async function sendMessage(requestId, text) {
  if (!db || !requestId || requestId.startsWith("demo_")) return;
  await addDoc(collection(db, "requests", requestId, "messages"), {
    text,
    senderId: getUID(),
    createdAt: serverTimestamp(),
  });
}

export function listenToMessages(requestId, callback) {
  if (!db || !requestId || requestId.startsWith("demo_")) {
    return () => {};
  }
  const q = query(
    collection(db, "requests", requestId, "messages"),
    orderBy("createdAt", "asc")
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const messages = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      callback(messages);
    },
    (err) => {
      console.warn("listenToMessages error:", err.message);
    }
  );
}

// ---------------------------------------------------------------------------
// SESSION TEARDOWN — ephemeral purge
// ---------------------------------------------------------------------------

export async function deleteRequestSession(requestId) {
  if (!db || !requestId || requestId.startsWith("demo_")) return;
  try {
    const messagesRef = collection(db, "requests", requestId, "messages");
    const snapshot = await getDocs(messagesRef);
    const deletePromises = snapshot.docs.map((d) => deleteDoc(d.ref));
    await Promise.all(deletePromises);

    await deleteDoc(doc(db, "requests", requestId));
  } catch (err) {
    console.warn(
      "deleteRequestSession error (session may already be gone):",
      err.message
    );
  }
}
