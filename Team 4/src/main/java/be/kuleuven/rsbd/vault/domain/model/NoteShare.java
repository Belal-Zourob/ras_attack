package be.kuleuven.rsbd.vault.domain.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "note_shares", uniqueConstraints = {
        @UniqueConstraint(name = "uk_note_share_recipient", columnNames = {"note_id", "recipient_id"})
})
public class NoteShare {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "note_id", nullable = false)
    private Note note;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "owner_id", nullable = false)
    private UserAccount owner;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "recipient_id", nullable = false)
    private UserAccount recipient;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private SharePermission permission = SharePermission.READ;

    @Column(nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public NoteShare() {
    }

    public NoteShare(Note note, UserAccount owner, UserAccount recipient, SharePermission permission) {
        this.note = note;
        this.owner = owner;
        this.recipient = recipient;
        this.permission = permission;
        this.createdAt = Instant.now();
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Note getNote() {
        return note;
    }

    public void setNote(Note note) {
        this.note = note;
    }

    public UserAccount getOwner() {
        return owner;
    }

    public void setOwner(UserAccount owner) {
        this.owner = owner;
    }

    public UserAccount getRecipient() {
        return recipient;
    }

    public void setRecipient(UserAccount recipient) {
        this.recipient = recipient;
    }

    public SharePermission getPermission() {
        return permission;
    }

    public void setPermission(SharePermission permission) {
        this.permission = permission;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }
}
