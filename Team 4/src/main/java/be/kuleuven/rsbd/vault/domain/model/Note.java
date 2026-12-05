package be.kuleuven.rsbd.vault.domain.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "notes", indexes = {
        @Index(name = "idx_note_uuid", columnList = "noteUuid", unique = true),
        @Index(name = "idx_note_owner", columnList = "owner_id")
})
public class Note {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 64)
    private String noteUuid;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "vault_id", nullable = false)
    private Vault vault;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "owner_id", nullable = false)
    private UserAccount owner;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String rawContent;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String sanitizedHtml;

    @Column(nullable = false, length = 256)
    private String tags = "";

    @Column(nullable = false, length = 32)
    private String classification = "CONFIDENTIAL";

    @Column(nullable = false)
    private boolean pinned = false;

    @Column(nullable = false)
    private int relevanceScoreBase = 100;

    @Column(nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    @Column(nullable = false)
    private Instant updatedAt = Instant.now();

    public Note() {
    }

    public Note(String noteUuid, Vault vault, UserAccount owner, String title, String rawContent, String sanitizedHtml, String tags, String classification) {
        this.noteUuid = noteUuid;
        this.vault = vault;
        this.owner = owner;
        this.title = title;
        this.rawContent = rawContent;
        this.sanitizedHtml = sanitizedHtml;
        this.tags = tags != null ? tags : "";
        this.classification = classification != null ? classification : "CONFIDENTIAL";
        this.createdAt = Instant.now();
        this.updatedAt = Instant.now();
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getNoteUuid() {
        return noteUuid;
    }

    public void setNoteUuid(String noteUuid) {
        this.noteUuid = noteUuid;
    }

    public Vault getVault() {
        return vault;
    }

    public void setVault(Vault vault) {
        this.vault = vault;
    }

    public UserAccount getOwner() {
        return owner;
    }

    public void setOwner(UserAccount owner) {
        this.owner = owner;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public String getRawContent() {
        return rawContent;
    }

    public void setRawContent(String rawContent) {
        this.rawContent = rawContent;
    }

    public String getSanitizedHtml() {
        return sanitizedHtml;
    }

    public void setSanitizedHtml(String sanitizedHtml) {
        this.sanitizedHtml = sanitizedHtml;
    }

    public String getTags() {
        return tags;
    }

    public void setTags(String tags) {
        this.tags = tags;
    }

    public String getClassification() {
        return classification;
    }

    public void setClassification(String classification) {
        this.classification = classification;
    }

    public boolean isPinned() {
        return pinned;
    }

    public void setPinned(boolean pinned) {
        this.pinned = pinned;
    }

    public int getRelevanceScoreBase() {
        return relevanceScoreBase;
    }

    public void setRelevanceScoreBase(int relevanceScoreBase) {
        this.relevanceScoreBase = relevanceScoreBase;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(Instant updatedAt) {
        this.updatedAt = updatedAt;
    }
}
