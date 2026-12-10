/**
 * Normalizes a participant name for consistent matching and key derivation.
 * @param {string} name
 * @returns {string}
 */
export function normalizeName(name) {
  return String(name).trim().toLowerCase().normalize('NFC');
}

/**
 * Generates a cryptographically strong random integer in [0, max).
 * @param {number} max
 * @returns {number}
 */
function randomInt(max) {
  const array = new Uint32Array(1);
  const limit = Math.floor(0x100000000 / max) * max;
  let rand;
  do {
    crypto.getRandomValues(array);
    rand = array[0];
  } while (rand >= limit);
  return rand % max;
}

/**
 * In-place Fisher-Yates shuffle using crypto.getRandomValues.
 * @template T
 * @param {T[]} list
 * @returns {T[]}
 */
function fisherYatesShuffle(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Builds an exclusion lookup Set of "normalizedGiver->normalizedReceiver".
 * @param {Array<{ giver: string, receiver: string }>} exclusions
 * @returns {Set<string>}
 */
function buildExclusionSet(exclusions = []) {
  const set = new Set();
  for (const rule of exclusions) {
    if (!rule?.giver || !rule?.receiver) continue;
    set.add(`${normalizeName(rule.giver)}->${normalizeName(rule.receiver)}`);
  }
  return set;
}

/**
 * Checks whether a candidate assignment list is a valid derangement
 * respecting all exclusion rules.
 * @param {Array<{ name: string }>} givers
 * @param {Array<{ name: string }>} receivers
 * @param {Set<string>} exclusionSet
 * @returns {boolean}
 */
function isValidAssignment(givers, receivers, exclusionSet) {
  for (let i = 0; i < givers.length; i++) {
    const gNorm = normalizeName(givers[i].name);
    const rNorm = normalizeName(receivers[i].name);
    if (gNorm === rNorm) return false;
    if (exclusionSet.has(`${gNorm}->${rNorm}`)) return false;
  }
  return true;
}

/**
 * Deterministic randomized backtracking fallback for highly constrained graphs.
 * @param {Array<{ name: string, pin: string }>} participants
 * @param {Set<string>} exclusionSet
 * @returns {Array<{ giver: string, receiver: string, pin: string }> | null}
 */
function solveWithBacktracking(participants, exclusionSet) {
  const n = participants.length;
  const used = new Array(n).fill(false);
  const result = new Array(n);

  // Order givers by fewest valid options first (MRV heuristic) for speed
  const candidatesPerGiver = participants.map((giver, gi) => {
    const gNorm = normalizeName(giver.name);
    const validIndices = [];
    for (let ri = 0; ri < n; ri++) {
      if (gi === ri) continue;
      const rNorm = normalizeName(participants[ri].name);
      if (!exclusionSet.has(`${gNorm}->${rNorm}`)) {
        validIndices.push(ri);
      }
    }
    return { gi, validIndices: fisherYatesShuffle(validIndices) };
  });

  candidatesPerGiver.sort((a, b) => a.validIndices.length - b.validIndices.length);

  if (candidatesPerGiver.some((c) => c.validIndices.length === 0)) {
    return null;
  }

  function backtrack(step) {
    if (step === n) return true;
    const { gi, validIndices } = candidatesPerGiver[step];
    for (const ri of validIndices) {
      if (!used[ri]) {
        used[ri] = true;
        result[gi] = {
          giver: participants[gi].name.trim(),
          receiver: participants[ri].name.trim(),
          pin: participants[gi].pin,
        };
        if (backtrack(step + 1)) return true;
        used[ri] = false;
      }
    }
    return false;
  }

  return backtrack(0) ? result : null;
}

/**
 * Generates a strict 1-to-1 closed permutation (derangement) for Secret Santa.
 * Guarantees 0 self-assignments, 0 duplicate receivers, and respects exclusions.
 *
 * @param {Array<{ name: string, pin: string }>} participants
 * @param {Array<{ giver: string, receiver: string }>} [exclusions=[]]
 * @returns {Array<{ giver: string, receiver: string, pin: string }>}
 */
export function generateDerangement(participants, exclusions = []) {
  if (!Array.isArray(participants) || participants.length < 3) {
    throw new Error('Se requieren al menos 3 participantes para realizar el sorteo.');
  }

  const seenNames = new Set();
  const cleanParticipants = participants.map((p) => {
    const trimmed = String(p.name || '').trim();
    if (!trimmed) {
      throw new Error('Todos los participantes deben tener un nombre válido.');
    }
    const norm = normalizeName(trimmed);
    if (seenNames.has(norm)) {
      throw new Error(`El nombre "${trimmed}" está duplicado. Cada participante debe ser único.`);
    }
    seenNames.add(norm);
    return { ...p, name: trimmed };
  });

  const exclusionSet = buildExclusionSet(exclusions);

  // Fast path: Fisher-Yates shuffle + validation
  const maxAttempts = 1500;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const shuffledReceivers = fisherYatesShuffle(cleanParticipants);
    if (isValidAssignment(cleanParticipants, shuffledReceivers, exclusionSet)) {
      return cleanParticipants.map((giver, idx) => ({
        giver: giver.name,
        receiver: shuffledReceivers[idx].name,
        pin: giver.pin,
      }));
    }
  }

  // Fallback: randomized MRV backtracking for tightly constrained exclusions
  const solved = solveWithBacktracking(cleanParticipants, exclusionSet);
  if (solved) {
    return solved;
  }

  throw new Error(
    'No es posible generar un sorteo válido con las reglas de exclusión actuales. Revisa que nadie tenga demasiadas restricciones.'
  );
}

/**
 * Verifies mathematically that a list of assignments is a valid derangement.
 * @param {Array<{ giver: string, receiver: string }>} assignments
 * @returns {{ valid: boolean, duplicates: number, selfAssignments: number, total: number }}
 */
export function verifyAssignmentsIntegrity(assignments) {
  if (!Array.isArray(assignments) || assignments.length === 0) {
    return { valid: false, duplicates: 0, selfAssignments: 0, total: 0 };
  }

  const receivers = assignments.map((a) => normalizeName(a.receiver));
  const uniqueReceivers = new Set(receivers);
  const duplicates = receivers.length - uniqueReceivers.size;
  const selfAssignments = assignments.filter(
    (a) => normalizeName(a.giver) === normalizeName(a.receiver)
  ).length;

  return {
    valid: duplicates === 0 && selfAssignments === 0,
    duplicates,
    selfAssignments,
    total: assignments.length,
  };
}
