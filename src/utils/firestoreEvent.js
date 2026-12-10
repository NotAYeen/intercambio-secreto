import {
  collection,
  doc,
  getDoc,
  getDocs,
  runTransaction,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { db } from './firebase.js';
import { normalizeName } from './matcher.js';
import {
  decryptAdminBundle,
  decryptReceiverForParticipant,
  decryptWithAdminPrivateKey,
  encryptAdminBundle,
  encryptReceiverForParticipant,
  encryptWithAdminPublicKey,
  generateAdminKeyPair,
  sha256Hex,
  shortSha256,
} from './crypto.js';

function generateEventId() {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}

/**
 * Creates a new Secret Santa event in Firestore.
 * Participants start unclaimed (`claimed: false`) so each user chooses their own PIN.
 */
export async function createFirestoreEvent({ title, date, adminSecret, assignments }) {
  const eventId = generateEventId();
  const { publicKeyJwk, privateKeyJwk } = await generateAdminKeyPair();

  const adminBlock = await encryptAdminBundle(adminSecret, {
    assignments: assignments.map(({ giver, receiver }) => ({ giver, receiver })),
    privateKeyJwk,
  });

  const batch = writeBatch(db);
  const eventRef = doc(db, 'events', eventId);

  batch.set(eventRef, {
    title: title.trim() || 'Intercambio Navideño',
    date,
    participants: assignments.map((a) => a.giver),
    adminPublicKey: publicKeyJwk,
    adminBlock,
    createdAt: serverTimestamp(),
  });

  for (const { giver, receiver } of assignments) {
    const participantId = await shortSha256(normalizeName(giver));
    const partRef = doc(db, 'events', eventId, 'participants', participantId);
    batch.set(partRef, {
      name: giver,
      claimed: false,
      claimedAt: null,
      pinHash: null,
      encryptedReceiver: null,
      encryptedPinForAdmin: null,
      receiverNamePlain: receiver,
    });
  }

  await batch.commit();
  return eventId;
}

/**
 * Loads public event metadata and participant claim statuses.
 */
export async function loadFirestoreEvent(eventId) {
  const eventRef = doc(db, 'events', eventId);
  const eventSnap = await getDoc(eventRef);
  if (!eventSnap.exists()) {
    throw new Error('No se encontró este sorteo. Verifica el enlace.');
  }

  const eventData = eventSnap.data();
  const partsSnap = await getDocs(collection(db, 'events', eventId, 'participants'));
  const participantDocs = {};
  partsSnap.forEach((d) => {
    const data = d.data();
    // Never expose receiverNamePlain to UI state here
    participantDocs[d.id] = {
      id: d.id,
      name: data.name,
      claimed: Boolean(data.claimed),
      encryptedReceiver: data.encryptedReceiver || null,
    };
  });

  return {
    eventId,
    title: eventData.title,
    date: eventData.date,
    participantNames: eventData.participants || [],
    adminPublicKey: eventData.adminPublicKey,
    adminBlock: eventData.adminBlock,
    participantDocs,
  };
}

/**
 * First-time claim: user chooses their own 4-digit PIN.
 * Atomically locks the participant record in Firestore so nobody else can overwrite or spy.
 */
export async function claimParticipantWithChosenPin({
  eventId,
  participantId,
  participantName,
  eventDate,
  adminPublicKey,
  chosenPin,
}) {
  const cleanPin = String(chosenPin).trim();
  if (!/^\d{4}$/.test(cleanPin)) {
    throw new Error('El PIN debe tener exactamente 4 dígitos.');
  }

  const pinHash = await sha256Hex(`${eventId}:${participantId}:${cleanPin}`);
  const encryptedPinForAdmin = await encryptWithAdminPublicKey(adminPublicKey, cleanPin);
  const partRef = doc(db, 'events', eventId, 'participants', participantId);

  const result = await runTransaction(db, async (tx) => {
    const snap = await tx.get(partRef);
    if (!snap.exists()) {
      throw new Error('Participante no encontrado en el sorteo.');
    }
    const data = snap.data();
    if (data.claimed) {
      throw new Error('ALREADY_CLAIMED');
    }

    const receiver = data.receiverNamePlain;
    const encryptedReceiver = await encryptReceiverForParticipant(
      participantName,
      participantId,
      cleanPin,
      { receiver, date: eventDate }
    );

    tx.update(partRef, {
      claimed: true,
      claimedAt: serverTimestamp(),
      pinHash,
      encryptedReceiver,
      encryptedPinForAdmin,
      receiverNamePlain: null,
    });

    return { receiver, date: eventDate };
  });

  return result;
}

/**
 * Returning user: verifies their chosen PIN against Firestore and decrypts their receiver.
 */
export async function unlockClaimedParticipant({
  eventId,
  participantId,
  participantName,
  pin,
}) {
  const cleanPin = String(pin).trim();
  const partRef = doc(db, 'events', eventId, 'participants', participantId);
  const snap = await getDoc(partRef);
  if (!snap.exists()) {
    throw new Error('Participante no encontrado.');
  }

  const data = snap.data();
  if (!data.claimed || !data.encryptedReceiver) {
    throw new Error('Este participante aún no ha elegido su PIN.');
  }

  const expectedHash = await sha256Hex(`${eventId}:${participantId}:${cleanPin}`);
  if (expectedHash !== data.pinHash) {
    throw new Error('PIN incorrecto');
  }

  return decryptReceiverForParticipant(
    participantName,
    participantId,
    cleanPin,
    data.encryptedReceiver
  );
}

/**
 * Admin Konami Audit: decrypts assignments AND every participant's self-chosen PIN.
 */
export async function decryptFirestoreAdminAudit({ eventId, adminBlock, adminSecret }) {
  const { assignments, privateKeyJwk } = await decryptAdminBundle(adminSecret, adminBlock);

  const partsSnap = await getDocs(collection(db, 'events', eventId, 'participants'));
  const pinsByGiver = {};

  for (const docSnap of partsSnap.docs) {
    const data = docSnap.data();
    if (data.claimed && data.encryptedPinForAdmin) {
      try {
        pinsByGiver[normalizeName(data.name)] = await decryptWithAdminPrivateKey(
          privateKeyJwk,
          data.encryptedPinForAdmin
        );
      } catch {
        pinsByGiver[normalizeName(data.name)] = 'Error al descifrar';
      }
    } else {
      pinsByGiver[normalizeName(data.name)] = 'Pendiente';
    }
  }

  return assignments.map((row) => ({
    giver: row.giver,
    receiver: row.receiver,
    pin: pinsByGiver[normalizeName(row.giver)] || 'Pendiente',
  }));
}
