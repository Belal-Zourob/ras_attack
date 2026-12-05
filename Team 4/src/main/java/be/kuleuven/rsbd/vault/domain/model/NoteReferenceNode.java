package be.kuleuven.rsbd.vault.domain.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "note_reference_nodes", indexes = {
        @Index(name = "idx_ref_source_note", columnList = "source_note_id"),
        @Index(name = "idx_ref_target_note", columnList = "target_note_id")
})
public class NoteReferenceNode {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "source_note_id", nullable = false)
    private Note sourceNote;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "target_note_id", nullable = false)
    private Note targetNote;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "created_by_id", nullable = false)
    private UserAccount createdBy;

    @Column(nullable = false, length = 140)
    private String referenceLabel;

    @Column(nullable = false, length = 64)
    private String referenceContext = "CITATION";

    @Column(nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public NoteReferenceNode() {
    }

    public NoteReferenceNode(Note sourceNote, Note targetNote, UserAccount createdBy, String referenceLabel, String referenceContext) {
        this.sourceNote = sourceNote;
        this.targetNote = targetNote;
        this.createdBy = createdBy;
        this.referenceLabel = referenceLabel;
        this.referenceContext = referenceContext != null ? referenceContext : "CITATION";
        this.createdAt = Instant.now();
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Note getSourceNote() {
        return sourceNote;
    }

    public void setSourceNote(Note sourceNote) {
        this.sourceNote = sourceNote;
    }

    public Note getTargetNote() {
        return targetNote;
    }

    public void setTargetNote(Note targetNote) {
        this.targetNote = targetNote;
    }

    public UserAccount getCreatedBy() {
        return createdBy;
    }

    public void setCreatedBy(UserAccount createdBy) {
        this.createdBy = createdBy;
    }

    public String getReferenceLabel() {
        return referenceLabel;
    }

    public void setReferenceLabel(String referenceLabel) {
        this.referenceLabel = referenceLabel;
    }

    public String getReferenceContext() {
        return referenceContext;
    }

    public void setReferenceContext(String referenceContext) {
        this.referenceContext = referenceContext;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }
}
