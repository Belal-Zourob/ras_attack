package be.kuleuven.rsbd.vault.engine.crypto;

import java.io.DataInputStream;
import java.io.DataOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;

public record BackupContainerHeader(
        byte version,
        byte[] pbkdf2Salt,
        long exportedAtEpochMillis,
        String vaultUuid
) {
    public static final byte[] MAGIC = "CVBK".getBytes(StandardCharsets.US_ASCII);
    public static final byte CURRENT_VERSION = 0x01;
    public static final int SALT_LENGTH = 16;

    public void writeTo(DataOutputStream out) throws IOException {
        out.write(MAGIC);
        out.writeByte(version);
        if (pbkdf2Salt == null || pbkdf2Salt.length != SALT_LENGTH) {
            throw new IllegalArgumentException("Invalid salt length");
        }
        out.write(pbkdf2Salt);
        out.writeLong(exportedAtEpochMillis);
        byte[] uuidBytes = vaultUuid.getBytes(StandardCharsets.UTF_8);
        if (uuidBytes.length > 128) {
            throw new IllegalArgumentException("Vault UUID too long");
        }
        out.writeShort(uuidBytes.length);
        out.write(uuidBytes);
    }

    public static BackupContainerHeader readFrom(DataInputStream in) throws IOException {
        byte[] magicBuf = new byte[4];
        in.readFully(magicBuf);
        if (!Arrays.equals(MAGIC, magicBuf)) {
            throw new IOException("Invalid backup container magic header");
        }
        byte ver = in.readByte();
        if (ver != CURRENT_VERSION) {
            throw new IOException("Unsupported backup container version: " + ver);
        }
        byte[] salt = new byte[SALT_LENGTH];
        in.readFully(salt);
        long timestamp = in.readLong();
        int uuidLen = in.readUnsignedShort();
        if (uuidLen <= 0 || uuidLen > 128) {
            throw new IOException("Corrupted vault UUID length in header");
        }
        byte[] uuidBytes = new byte[uuidLen];
        in.readFully(uuidBytes);
        return new BackupContainerHeader(ver, salt, timestamp, new String(uuidBytes, StandardCharsets.UTF_8));
    }
}
