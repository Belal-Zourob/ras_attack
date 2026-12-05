package be.kuleuven.rsbd.vault.engine.sanitizer;

import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

@Component
public class SecurityPolicyVisitor {

    private static final Set<String> ALLOWED_TAGS = Set.of(
            "p", "b", "strong", "i", "em", "u", "code", "pre", "ul", "ol", "li", "h3", "h4", "span", "a", "br", "blockquote"
    );

    private static final Set<String> ALLOWED_ATTRIBUTES = Set.of(
            "class", "href", "title", "data-label"
    );

    public void enforcePolicy(AstNode node) {
        List<AstNode> sanitizedChildren = new ArrayList<>();
        for (AstNode child : node.getChildren()) {
            if (child.getType() == AstNode.NodeType.TEXT) {
                sanitizedChildren.add(child);
            } else if (child.getType() == AstNode.NodeType.ELEMENT) {
                String tag = child.getTagName().toLowerCase(Locale.ROOT);
                if (!ALLOWED_TAGS.contains(tag)) {
                    continue;
                }
                sanitizeAttributes(tag, child.getAttributes());
                enforcePolicy(child);
                sanitizedChildren.add(child);
            }
        }
        node.getChildren().clear();
        node.getChildren().addAll(sanitizedChildren);
    }

    private void sanitizeAttributes(String tag, Map<String, String> attributes) {
        Iterator<Map.Entry<String, String>> it = attributes.entrySet().iterator();
        while (it.hasNext()) {
            Map.Entry<String, String> entry = it.next();
            String attrName = entry.getKey().toLowerCase(Locale.ROOT).trim();
            String attrVal = entry.getValue() != null ? entry.getValue().trim() : "";

            if (attrName.startsWith("on") || !ALLOWED_ATTRIBUTES.contains(attrName)) {
                it.remove();
                continue;
            }
            if ("href".equals(attrName)) {
                if (!"a".equals(tag) || !isSafeUrl(attrVal)) {
                    it.remove();
                }
            } else if ("class".equals(attrName) || "data-label".equals(attrName)) {
                if (!attrVal.matches("[a-zA-Z0-9_\\- ]{1,64}")) {
                    it.remove();
                }
            }
        }
    }

    private boolean isSafeUrl(String url) {
        String lower = url.toLowerCase(Locale.ROOT).replaceAll("[\\s\\u0000-\\u001f]+", "");
        return lower.startsWith("https://") || lower.startsWith("http://") || lower.startsWith("/notes/");
    }
}
