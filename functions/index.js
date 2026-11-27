const functions = require("firebase-functions");
const admin = require("firebase-admin");

admin.initializeApp();

const db = admin.firestore();
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BATCH_SIZE = 450;

/**
 * Calcula los recursos asignados en el pool del reseller a partir de un snapshot de clientes.
 * @param {FirebaseFirestore.QuerySnapshot} clientsSnapshot
 * @returns {{usedScreens: number, usedStorage: number}}
 */
function calculatePoolUsage(clientsSnapshot) {
    let usedScreens = 0;
    let usedStorage = 0;
    clientsSnapshot.forEach((doc) => {
        usedScreens += doc.data().screenLimit || 0;
        usedStorage += doc.data().storageLimit || 0;
    });
    return { usedScreens, usedStorage };
}

/**
 * Valida que el reseller exista, tenga rol 'reseller' y disponga de cupo suficiente en su pool.
 */
function assertResellerPoolCapacity(resellerDoc, clientsSnapshot, screenLimit, storageLimitBytes) {
    if (!resellerDoc.exists || resellerDoc.data().role !== "reseller") {
        throw new functions.https.HttpsError(
            "permission-denied",
            "No tienes permisos para realizar esta acción.",
        );
    }

    const resellerData = resellerDoc.data();
    const totalScreenLimit = resellerData.totalScreenLimit || 0;
    const totalStorageLimit = resellerData.totalStorageLimit || 0;
    const { usedScreens, usedStorage } = calculatePoolUsage(clientsSnapshot);

    if (usedScreens + screenLimit > totalScreenLimit) {
        throw new functions.https.HttpsError(
            "resource-exhausted",
            "No tienes suficientes pantallas en tu pool para asignar esta cantidad.",
        );
    }
    if (usedStorage + storageLimitBytes > totalStorageLimit) {
        throw new functions.https.HttpsError(
            "resource-exhausted",
            "No tienes suficiente almacenamiento en tu pool para asignar esta cantidad.",
        );
    }
}

/**
 * Cloud Function para crear una sub-cuenta (cliente) para un reseller.
 * Es una función "onCall", lo que significa que se invoca desde el cliente
 * y automáticamente maneja la autenticación del usuario que la llama.
 */
exports.createClientUser = functions.https.onCall(async (data, context) => {
    // 1. VERIFICACIÓN DE SEGURIDAD: Asegurarse de que el usuario que llama está autenticado.
    if (!context.auth) {
        throw new functions.https.HttpsError(
            "unauthenticated",
            "La función solo puede ser llamada por un usuario autenticado.",
        );
    }

    const resellerId = context.auth.uid;
    const { email, password, screenLimit, storageLimitBytes } = data || {};
    const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";

    // Validación estricta de tipos y rangos de entrada
    if (
        !EMAIL_REGEX.test(normalizedEmail) ||
        typeof password !== "string" ||
        password.length < 6 ||
        typeof screenLimit !== "number" ||
        !Number.isInteger(screenLimit) ||
        screenLimit < 0 ||
        typeof storageLimitBytes !== "number" ||
        !Number.isFinite(storageLimitBytes) ||
        storageLimitBytes < 0
    ) {
        throw new functions.https.HttpsError(
            "invalid-argument",
            "Por favor, proporciona datos válidos.",
        );
    }

    const resellerRef = db.collection("users").doc(resellerId);
    const clientsQuery = db.collection("users").where("ownerId", "==", resellerId);

    // 2. PRE-VERIFICACIÓN DE PERMISOS Y POOL antes de crear el usuario en Auth
    const [preResellerDoc, preClientsSnapshot] = await Promise.all([
        resellerRef.get(),
        clientsQuery.get(),
    ]);
    assertResellerPoolCapacity(preResellerDoc, preClientsSnapshot, screenLimit, storageLimitBytes);

    // 3. CREACIÓN EN AUTH (fuera de la transacción para evitar usuarios huérfanos en reintentos)
    let newUserRecord;
    try {
        newUserRecord = await admin.auth().createUser({
            email: normalizedEmail,
            password: password,
            emailVerified: true, // Lo creamos como verificado ya que el reseller es responsable.
        });
    } catch (authError) {
        if (authError.code === "auth/email-already-exists") {
            throw new functions.https.HttpsError(
                "already-exists",
                "Ya existe una cuenta registrada con ese correo electrónico.",
            );
        }
        if (authError.code === "auth/invalid-email" || authError.code === "auth/invalid-password") {
            throw new functions.https.HttpsError(
                "invalid-argument",
                "El correo o la contraseña no son válidos.",
            );
        }
        console.error("Error al crear usuario en Auth:", authError);
        throw new functions.https.HttpsError(
            "internal",
            "No se pudo crear la cuenta del cliente.",
        );
    }

    // 4. REGISTRO TRANSACCIONAL EN FIRESTORE (con rollback en Auth si falla)
    try {
        await db.runTransaction(async (transaction) => {
            const [resellerDoc, clientsSnapshot] = await Promise.all([
                transaction.get(resellerRef),
                transaction.get(clientsQuery),
            ]);

            assertResellerPoolCapacity(resellerDoc, clientsSnapshot, screenLimit, storageLimitBytes);

            const newUserRef = db.collection("users").doc(newUserRecord.uid);
            transaction.set(newUserRef, {
                email: normalizedEmail,
                ownerId: resellerId, // VITAL: Enlazamos al reseller.
                role: "client",
                status: "active",
                screenLimit: screenLimit,
                storageLimit: storageLimitBytes,
                createdAt: admin.firestore.FieldValue.serverTimestamp(),
            });
        });

        return { success: true, message: "Cliente creado con éxito.", userId: newUserRecord.uid };
    } catch (txError) {
        await admin.auth().deleteUser(newUserRecord.uid).catch((cleanupErr) => {
            console.error(`Fallo al revertir usuario Auth huérfano ${newUserRecord.uid}:`, cleanupErr);
        });
        if (txError instanceof functions.https.HttpsError) {
            throw txError;
        }
        console.error("Error en transacción al crear cliente:", txError);
        throw new functions.https.HttpsError(
            "internal",
            "Ocurrió un error al registrar la sub-cuenta.",
        );
    }
});

/**
 * Cloud Function para eliminar una sub-cuenta (cliente) y todos sus datos asociados.
 */
exports.deleteClientUser = functions.https.onCall(async (data, context) => {
    // 1. VERIFICACIÓN DE SEGURIDAD
    if (!context.auth) {
        throw new functions.https.HttpsError("unauthenticated", "La función solo puede ser llamada por un usuario autenticado.");
    }

    const resellerId = context.auth.uid;
    const { subAccountId } = data || {};

    if (typeof subAccountId !== "string" || subAccountId.trim().length === 0 || subAccountId === resellerId) {
        throw new functions.https.HttpsError("invalid-argument", "Se requiere un ID de sub-cuenta válido.");
    }

    const cleanSubAccountId = subAccountId.trim();
    const resellerRef = db.collection("users").doc(resellerId);
    const subAccountRef = db.collection("users").doc(cleanSubAccountId);

    const [resellerDoc, subAccountDoc] = await Promise.all([resellerRef.get(), subAccountRef.get()]);

    // 2. VERIFICACIÓN DE PERMISOS
    if (!resellerDoc.exists || resellerDoc.data().role !== "reseller") {
        throw new functions.https.HttpsError("permission-denied", "No tienes permisos de reseller.");
    }

    if (!subAccountDoc.exists || subAccountDoc.data().ownerId !== resellerId) {
        throw new functions.https.HttpsError("permission-denied", "No eres el propietario de esta sub-cuenta.");
    }

    // 3. ELIMINACIÓN DE DATOS
    try {
        // 3.1. Eliminar usuario de Firebase Authentication
        await admin.auth().deleteUser(cleanSubAccountId);

        // 3.2. Eliminar documento del usuario en Firestore
        await db.collection("users").doc(cleanSubAccountId).delete();

        // 3.3. Obtener todas las referencias a documentos y archivos para eliminar
        const collectionsToDelete = ["media", "playlists", "musicPlaylists", "screens", "groups", "qrMenus"];
        const docsToDeleteRefs = [];
        const filesToDeletePaths = [];

        for (const collectionName of collectionsToDelete) {
            const querySnapshot = await db.collection(collectionName).where("userId", "==", cleanSubAccountId).get();
            querySnapshot.forEach((doc) => {
                docsToDeleteRefs.push(doc.ref);
                if (collectionName === "media") {
                    const mediaData = doc.data();
                    if (mediaData.storagePath) {
                        filesToDeletePaths.push(mediaData.storagePath);
                    }
                    if (mediaData.thumbnailStoragePath) {
                        filesToDeletePaths.push(mediaData.thumbnailStoragePath);
                    }
                }
            });
        }

        // 3.4. Eliminar todos los documentos de Firestore en lotes seguros (< 500 por batch)
        for (let i = 0; i < docsToDeleteRefs.length; i += BATCH_SIZE) {
            const batch = db.batch();
            const chunk = docsToDeleteRefs.slice(i, i + BATCH_SIZE);
            chunk.forEach((ref) => batch.delete(ref));
            await batch.commit();
        }

        // 3.5. Eliminar todos los archivos de Storage asociados
        const deletePromises = filesToDeletePaths.map((path) => {
            return admin.storage().bucket().file(path).delete().catch((err) => {
                console.error(`Fallo al eliminar el archivo de Storage ${path}:`, err);
            });
        });

        await Promise.all(deletePromises);

        return { success: true, message: "Cliente y todos sus datos eliminados con éxito." };
    } catch (error) {
        console.error("Error al eliminar la sub-cuenta:", error);
        throw new functions.https.HttpsError("internal", "Ocurrió un error al eliminar la cuenta.");
    }
});

