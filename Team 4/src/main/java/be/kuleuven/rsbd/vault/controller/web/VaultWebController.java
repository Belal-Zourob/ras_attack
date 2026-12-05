package be.kuleuven.rsbd.vault.controller.web;

import be.kuleuven.rsbd.vault.domain.model.Attachment;
import be.kuleuven.rsbd.vault.domain.model.Note;
import be.kuleuven.rsbd.vault.domain.model.NoteShare;
import be.kuleuven.rsbd.vault.domain.model.SharePermission;
import be.kuleuven.rsbd.vault.domain.model.UserAccount;
import be.kuleuven.rsbd.vault.domain.model.Vault;
import be.kuleuven.rsbd.vault.engine.acl.PermissionGraphEvaluator;
import be.kuleuven.rsbd.vault.engine.security.VaultPrincipal;
import be.kuleuven.rsbd.vault.service.AttachmentService;
import be.kuleuven.rsbd.vault.service.BackupRestoreService;
import be.kuleuven.rsbd.vault.service.NoteService;
import be.kuleuven.rsbd.vault.service.ShareService;
import be.kuleuven.rsbd.vault.service.VaultUserService;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;

@Controller
public class VaultWebController {

    private final VaultUserService vaultUserService;
    private final NoteService noteService;
    private final AttachmentService attachmentService;
    private final ShareService shareService;
    private final BackupRestoreService backupRestoreService;
    private final PermissionGraphEvaluator permissionEvaluator;

    public VaultWebController(VaultUserService vaultUserService,
                              NoteService noteService,
                              AttachmentService attachmentService,
                              ShareService shareService,
                              BackupRestoreService backupRestoreService,
                              PermissionGraphEvaluator permissionEvaluator) {
        this.vaultUserService = vaultUserService;
        this.noteService = noteService;
        this.attachmentService = attachmentService;
        this.shareService = shareService;
        this.backupRestoreService = backupRestoreService;
        this.permissionEvaluator = permissionEvaluator;
    }

    @GetMapping("/dashboard")
    public String dashboard(@AuthenticationPrincipal VaultPrincipal principal,
                            @RequestParam(value = "q", required = false) String query,
                            @RequestParam(value = "sort", required = false) String sort,
                            Model model) {
        UserAccount user = vaultUserService.requireUser(principal.getUserId());
        Vault vault = vaultUserService.requireOrProvisionVault(principal.getUserId());
        List<Note> myNotes = noteService.searchOwnedNotes(principal.getUserId(), query, sort);
        List<NoteShare> sharedWithMe = shareService.listNotesSharedWithUser(principal.getUserId());

        model.addAttribute("user", user);
        model.addAttribute("vault", vault);
        model.addAttribute("myNotes", myNotes);
        model.addAttribute("sharedWithMe", sharedWithMe);
        model.addAttribute("auditLogs", vaultUserService.getRecentAuditLogs(user.getUsername()));
        model.addAttribute("searchQuery", query != null ? query : "");
        model.addAttribute("sortOption", sort != null ? sort : "updated_at");
        return "dashboard";
    }

    @GetMapping("/vault/setup")
    public String vaultSetupPage(@AuthenticationPrincipal VaultPrincipal principal, Model model) {
        UserAccount user = vaultUserService.requireUser(principal.getUserId());
        Vault vault = vaultUserService.requireOrProvisionVault(principal.getUserId());
        model.addAttribute("user", user);
        model.addAttribute("vault", vault);
        return "vault-setup";
    }

    @PostMapping("/vault/setup")
    public String updateVaultSetup(@AuthenticationPrincipal VaultPrincipal principal,
                                   @RequestParam("vaultName") String vaultName,
                                   @RequestParam(value = "vaultDescription", required = false) String vaultDescription,
                                   RedirectAttributes redirectAttributes) {
        try {
            vaultUserService.updateVaultSettings(principal.getUserId(), vaultName, vaultDescription);
            redirectAttributes.addFlashAttribute("statusMessage", "Workspace settings updated.");
            return "redirect:/dashboard";
        } catch (IllegalArgumentException ex) {
            redirectAttributes.addFlashAttribute("errorMessage", ex.getMessage());
            return "redirect:/vault/setup";
        }
    }

    @GetMapping("/notes/new")
    public String newNoteForm(@AuthenticationPrincipal VaultPrincipal principal, Model model) {
        model.addAttribute("vault", vaultUserService.requireOrProvisionVault(principal.getUserId()));
        return "note-create";
    }

    @PostMapping("/notes")
    public String createNote(@AuthenticationPrincipal VaultPrincipal principal,
                             @RequestParam("title") String title,
                             @RequestParam("rawContent") String rawContent,
                             @RequestParam(value = "tags", required = false) String tags,
                             @RequestParam(value = "classification", defaultValue = "CONFIDENTIAL") String classification,
                             @RequestParam(value = "pinned", defaultValue = "false") boolean pinned,
                             RedirectAttributes redirectAttributes) {
        Note created = noteService.createNote(principal.getUserId(), title, rawContent, tags, classification, pinned);
        redirectAttributes.addFlashAttribute("statusMessage", "Note saved.");
        return "redirect:/notes/" + created.getNoteUuid();
    }

    @GetMapping("/notes/{noteUuid}")
    public String viewNote(@AuthenticationPrincipal VaultPrincipal principal,
                           @PathVariable("noteUuid") String noteUuid,
                           Model model) {
        Note note = noteService.getAuthorizedNote(principal.getUserId(), noteUuid);
        List<Attachment> attachments = attachmentService.listAttachmentsForNote(principal.getUserId(), note);
        List<NoteShare> shares = shareService.listSharesForNote(principal.getUserId(), note);
        List<Note> referencedNotes = noteService.getAuthorizedReferencedNotes(principal.getUserId(), note);

        model.addAttribute("note", note);
        model.addAttribute("attachments", attachments);
        model.addAttribute("shares", shares);
        model.addAttribute("referencedNotes", referencedNotes);
        model.addAttribute("isOwner", permissionEvaluator.isOwner(principal.getUserId(), note));
        model.addAttribute("canWrite", permissionEvaluator.canWrite(principal.getUserId(), note));
        return "note-detail";
    }

    @PostMapping("/notes/{noteUuid}/edit")
    public String editNote(@AuthenticationPrincipal VaultPrincipal principal,
                           @PathVariable("noteUuid") String noteUuid,
                           @RequestParam("title") String title,
                           @RequestParam("rawContent") String rawContent,
                           @RequestParam(value = "tags", required = false) String tags,
                           @RequestParam(value = "classification", required = false) String classification,
                           @RequestParam(value = "pinned", defaultValue = "false") boolean pinned,
                           RedirectAttributes redirectAttributes) {
        noteService.updateNote(principal.getUserId(), noteUuid, title, rawContent, tags, classification, pinned);
        redirectAttributes.addFlashAttribute("statusMessage", "Changes saved.");
        return "redirect:/notes/" + noteUuid;
    }

    @PostMapping("/notes/{noteUuid}/delete")
    public String deleteNote(@AuthenticationPrincipal VaultPrincipal principal,
                             @PathVariable("noteUuid") String noteUuid,
                             RedirectAttributes redirectAttributes) {
        noteService.deleteNote(principal.getUserId(), noteUuid);
        redirectAttributes.addFlashAttribute("statusMessage", "Note moved to trash.");
        return "redirect:/dashboard";
    }

    @PostMapping("/notes/{noteUuid}/attachments")
    public String uploadAttachment(@AuthenticationPrincipal VaultPrincipal principal,
                                   @PathVariable("noteUuid") String noteUuid,
                                   @RequestParam("file") MultipartFile file,
                                   RedirectAttributes redirectAttributes) throws IOException {
        attachmentService.uploadAttachment(principal.getUserId(), noteUuid, file);
        redirectAttributes.addFlashAttribute("statusMessage", "File attached.");
        return "redirect:/notes/" + noteUuid;
    }

    @GetMapping("/attachments/{attachmentUuid}")
    public ResponseEntity<byte[]> downloadAttachment(@AuthenticationPrincipal VaultPrincipal principal,
                                                     @PathVariable("attachmentUuid") String attachmentUuid) throws IOException {
        AttachmentService.DownloadedAttachment file =
                attachmentService.downloadAttachment(principal.getUserId(), attachmentUuid);

        ContentDisposition disposition = ContentDisposition.attachment()
                .filename(file.filename(), StandardCharsets.UTF_8)
                .build();

        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
                .header("X-Content-Type-Options", "nosniff")
                .contentType(MediaType.parseMediaType(file.contentType()))
                .body(file.data());
    }

    @PostMapping("/notes/{noteUuid}/attachments/{attachmentUuid}/delete")
    public String deleteAttachment(@AuthenticationPrincipal VaultPrincipal principal,
                                   @PathVariable("noteUuid") String noteUuid,
                                   @PathVariable("attachmentUuid") String attachmentUuid,
                                   RedirectAttributes redirectAttributes) {
        attachmentService.deleteAttachment(principal.getUserId(), attachmentUuid);
        redirectAttributes.addFlashAttribute("statusMessage", "Attachment removed.");
        return "redirect:/notes/" + noteUuid;
    }

    @PostMapping("/notes/{noteUuid}/shares")
    public String shareNote(@AuthenticationPrincipal VaultPrincipal principal,
                            @PathVariable("noteUuid") String noteUuid,
                            @RequestParam("targetUsername") String targetUsername,
                            @RequestParam(value = "permission", defaultValue = "READ") SharePermission permission,
                            RedirectAttributes redirectAttributes) {
        try {
            shareService.shareNoteWithUser(principal.getUserId(), noteUuid, targetUsername, permission);
            redirectAttributes.addFlashAttribute("statusMessage", "Note shared with " + targetUsername);
        } catch (IllegalArgumentException ex) {
            redirectAttributes.addFlashAttribute("errorMessage", ex.getMessage());
        }
        return "redirect:/notes/" + noteUuid;
    }

    @PostMapping("/notes/{noteUuid}/shares/{shareId}/revoke")
    public String revokeShare(@AuthenticationPrincipal VaultPrincipal principal,
                              @PathVariable("noteUuid") String noteUuid,
                              @PathVariable("shareId") Long shareId,
                              RedirectAttributes redirectAttributes) {
        shareService.revokeShare(principal.getUserId(), noteUuid, shareId);
        redirectAttributes.addFlashAttribute("statusMessage", "Collaborator removed.");
        return "redirect:/notes/" + noteUuid;
    }

    @PostMapping("/notes/{noteUuid}/references")
    public String addCitationReference(@AuthenticationPrincipal VaultPrincipal principal,
                                       @PathVariable("noteUuid") String noteUuid,
                                       @RequestParam("targetNoteUuid") String targetNoteUuid,
                                       @RequestParam(value = "referenceLabel", required = false) String referenceLabel,
                                       RedirectAttributes redirectAttributes) {
        try {
            noteService.addCitationReference(principal.getUserId(), noteUuid, targetNoteUuid, referenceLabel);
            redirectAttributes.addFlashAttribute("statusMessage", "Related note linked.");
        } catch (RuntimeException ex) {
            redirectAttributes.addFlashAttribute("errorMessage", ex.getMessage());
        }
        return "redirect:/notes/" + noteUuid;
    }

    @GetMapping("/backup")
    public String backupPage(@AuthenticationPrincipal VaultPrincipal principal, Model model) {
        model.addAttribute("vault", vaultUserService.requireOrProvisionVault(principal.getUserId()));
        return "backup";
    }

    @PostMapping("/backup/export")
    public ResponseEntity<byte[]> exportBackup(@AuthenticationPrincipal VaultPrincipal principal,
                                               @RequestParam("passphrase") String passphrase) throws IOException {
        byte[] archive = backupRestoreService.exportEncryptedBackup(principal.getUserId(), passphrase);
        ContentDisposition disposition = ContentDisposition.attachment()
                .filename("notevault-export.vaultbak", StandardCharsets.UTF_8)
                .build();
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
                .contentType(MediaType.APPLICATION_OCTET_STREAM)
                .body(archive);
    }

    @PostMapping("/backup/import")
    public String importBackup(@AuthenticationPrincipal VaultPrincipal principal,
                               @RequestParam("backupFile") MultipartFile backupFile,
                               @RequestParam("passphrase") String passphrase,
                               RedirectAttributes redirectAttributes) {
        try {
            BackupRestoreService.RestoreSummary summary = backupRestoreService.importEncryptedBackup(
                    principal.getUserId(),
                    backupFile.getBytes(),
                    passphrase
            );
            redirectAttributes.addFlashAttribute(
                    "statusMessage",
                    "Import complete: " + summary.restoredNotesCount() + " notes and " + summary.restoredAttachmentsCount() + " files imported."
            );
        } catch (Exception ex) {
            redirectAttributes.addFlashAttribute("errorMessage", "Could not import archive. Please check your password and file.");
        }
        return "redirect:/backup";
    }
}
