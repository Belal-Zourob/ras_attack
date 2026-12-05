package be.kuleuven.rsbd.vault.engine.crypto;

import tools.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Component;

import javax.crypto.spec.SecretKeySpec;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.DataInputStream;
import java.io.DataOutputStream;
import java.io.IOException;
import java.security.GeneralSecurityException;
import java.util.List;

@Component
public class BackupArchiveSerializer
{

    public static final String SECTION_MANIFEST = "SECTION_MANIFEST_V1";
    public static final String SECTION_PAYLOAD = "SECTION_PAYLOAD_V1";
    private static final int MAX_FRAME_SIZE = 15 * 1024 * 1024;

    private final HkdfKeyRatchet keyRatchet;
    private final DeterministicIvGenerator ivGenerator;
    private final GcmFrameCipher frameCipher;
    private final ObjectMapper objectMapper;

    public BackupArchiveSerializer(HkdfKeyRatchet keyRatchet,
                                   DeterministicIvGenerator ivGenerator,
                                   GcmFrameCipher frameCipher,
                                   ObjectMapper objectMapper)
    {
        this.keyRatchet = keyRatchet;
        this.ivGenerator = ivGenerator;
        this.frameCipher = frameCipher;
        this.objectMapper = objectMapper;
    }

    public byte[] serializeEncryptedArchive(String vaultUuid,
                                            String passphrase,
                                            DiagnosticManifestSection manifestSection,
                                            VaultBackupPayload payloadSection) throws IOException
    {
        byte[] salt = ivGenerator.generateSalt(BackupContainerHeader.SALT_LENGTH);
        BackupContainerHeader header = new BackupContainerHeader(
                BackupContainerHeader.CURRENT_VERSION,
                salt,
                System.currentTimeMillis(),
                vaultUuid
        );

        byte[] masterKey = keyRatchet.deriveMasterKey(passphrase, salt);
        SecretKeySpec containerKey = keyRatchet.deriveContainerKey(masterKey, salt);

        byte[] manifestPlainBytes = objectMapper.writeValueAsBytes(manifestSection);
        byte[] payloadPlainBytes = objectMapper.writeValueAsBytes(payloadSection);

        int manifestChunkIndex = keyRatchet.beginSection(SECTION_MANIFEST);
        byte[] manifestIv = ivGenerator.nextFrameIv(salt, SECTION_MANIFEST, manifestChunkIndex);
        GcmFrameCipher.EncryptedFrame encryptedManifest =
                frameCipher.encryptFrame(containerKey, manifestIv, SECTION_MANIFEST, manifestChunkIndex, manifestPlainBytes);

        int payloadChunkIndex = keyRatchet.beginSection(SECTION_PAYLOAD);
        byte[] payloadIv = ivGenerator.nextFrameIv(salt, SECTION_PAYLOAD, payloadChunkIndex);
        GcmFrameCipher.EncryptedFrame encryptedPayload =
                frameCipher.encryptFrame(containerKey, payloadIv, SECTION_PAYLOAD, payloadChunkIndex, payloadPlainBytes);

        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        try (DataOutputStream out = new DataOutputStream(baos))
        {
            header.writeTo(out);
            writeFrame(out, encryptedManifest);
            writeFrame(out, encryptedPayload);
        }
        return baos.toByteArray();
    }

    public DecryptedBackupContainer deserializeEncryptedArchive(byte[] archiveBytes,
                                                                String passphrase) throws IOException, GeneralSecurityException
    {
        try (DataInputStream in = new DataInputStream(new ByteArrayInputStream(archiveBytes)))
        {
            BackupContainerHeader header = BackupContainerHeader.readFrom(in);
            GcmFrameCipher.EncryptedFrame encryptedManifest = readFrame(in);
            GcmFrameCipher.EncryptedFrame encryptedPayload = readFrame(in);

            byte[] masterKey = keyRatchet.deriveMasterKey(passphrase, header.pbkdf2Salt());
            SecretKeySpec containerKey = keyRatchet.deriveContainerKey(masterKey, header.pbkdf2Salt());

            byte[] manifestBytes = frameCipher.decryptFrame(containerKey, encryptedManifest, SECTION_MANIFEST);
            byte[] payloadBytes = frameCipher.decryptFrame(containerKey, encryptedPayload, SECTION_PAYLOAD);

            DiagnosticManifestSection manifest = objectMapper.readValue(manifestBytes, DiagnosticManifestSection.class);
            VaultBackupPayload payload = objectMapper.readValue(payloadBytes, VaultBackupPayload.class);
            return new DecryptedBackupContainer(header, manifest, payload);
        }
    }

    private void writeFrame(DataOutputStream out, GcmFrameCipher.EncryptedFrame frame) throws IOException
    {
        out.writeInt(frame.frameSequence());
        out.writeByte(frame.iv().length);
        out.write(frame.iv());
        out.writeInt(frame.ciphertext().length);
        out.write(frame.ciphertext());
    }

    private GcmFrameCipher.EncryptedFrame readFrame(DataInputStream in) throws IOException
    {
        int seq = in.readInt();
        int ivLen = in.readUnsignedByte();
        if (ivLen != DeterministicIvGenerator.GCM_IV_LENGTH)
        {
            throw new IOException("Invalid GCM IV length: " + ivLen);
        }
        byte[] iv = new byte[ivLen];
        in.readFully(iv);
        int cipherLen = in.readInt();
        if (cipherLen <= 0 || cipherLen > MAX_FRAME_SIZE)
        {
            throw new IOException("Invalid frame ciphertext length: " + cipherLen);
        }
        byte[] ciphertext = new byte[cipherLen];
        in.readFully(ciphertext);
        return new GcmFrameCipher.EncryptedFrame(seq, iv, ciphertext);
    }

    public record DiagnosticManifestSection(
            String formatIdentifier,
            String exporterUsername,
            String vaultUuid,
            int noteCount,
            int attachmentCount,
            String schemaPolicyBanner
    )
    {
    }

    public record VaultBackupPayload(
            List<ExportedNoteRecord> notes,
            List<ExportedAttachmentRecord> attachments
    )
    {
    }

    public record ExportedNoteRecord(
            String noteUuid,
            String title,
            String rawContent,
            String tags,
            String classification,
            boolean pinned
    )
    {
    }

    public record ExportedAttachmentRecord(
            String attachmentUuid,
            String parentNoteUuid,
            String originalFilename,
            String contentType,
            String sha256Checksum,
            String storageReferenceKey,
            byte[] fileData
    )
    {
    }

    public record DecryptedBackupContainer(
            BackupContainerHeader header,
            DiagnosticManifestSection manifest,
            VaultBackupPayload payload
    )
    {
    }
}