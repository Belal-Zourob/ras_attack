package be.kuleuven.rsbd.vault.domain.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "vaults", indexes = {
        @Index(name = "idx_vault_uuid", columnList = "vaultUuid", unique = true)
})
public class Vault {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 64)
    private String vaultUuid;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "owner_id", nullable = false, unique = true)
    private UserAccount owner;

    @Column(nullable = false, length = 120)
    private String name;

    @Column(length = 500)
    private String description;

    @Column(nullable = false, length = 32)
    private String securityLevel = "HIGH_ASSURANCE";

    @Column(nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public Vault() {
    }

    public Vault(String vaultUuid, UserAccount owner, String name, String description) {
        this.vaultUuid = vaultUuid;
        this.owner = owner;
        this.name = name;
        this.description = description;
        this.createdAt = Instant.now();
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getVaultUuid() {
        return vaultUuid;
    }

    public void setVaultUuid(String vaultUuid) {
        this.vaultUuid = vaultUuid;
    }

    public UserAccount getOwner() {
        return owner;
    }

    public void setOwner(UserAccount owner) {
        this.owner = owner;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public String getSecurityLevel() {
        return securityLevel;
    }

    public void setSecurityLevel(String securityLevel) {
        this.securityLevel = securityLevel;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }
}