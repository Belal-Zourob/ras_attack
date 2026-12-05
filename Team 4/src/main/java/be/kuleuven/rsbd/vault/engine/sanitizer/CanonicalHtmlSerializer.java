package be.kuleuven.rsbd.vault.engine.sanitizer;

import org.springframework.stereotype.Component;

import java.util.Map;
import java.util.Set;

@Component
public class CanonicalHtmlSerializer {

    private static final Set<String> VOID_TAGS = Set.of("br", "hr");

    public String serialize(AstNode root) {
        StringBuilder out = new StringBuilder();
        serializeNode(root, out);
        return out.toString();
    }

    private void serializeNode(AstNode node, StringBuilder out) {
        if (node.getType() == AstNode.NodeType.DOCUMENT) {
            for (AstNode child : node.getChildren()) {
                serializeNode(child, out);
            }
        } else if (node.getType() == AstNode.NodeType.TEXT) {
            out.append(escapeHtmlText(node.getTextContent()));
        } else if (node.getType() == AstNode.NodeType.ELEMENT) {
            String tag = node.getTagName();
            out.append('<').append(tag);
            for (Map.Entry<String, String> entry : node.getAttributes().entrySet()) {
                out.append(' ')
                   .append(escapeAttributeName(entry.getKey()))
                   .append("=\"")
                   .append(escapeHtmlAttribute(entry.getValue()))
                   .append('"');
            }
            out.append('>');
            if (!VOID_TAGS.contains(tag)) {
                for (AstNode child : node.getChildren()) {
                    serializeNode(child, out);
                }
                out.append("</").append(tag).append('>');
            }
        }
    }

    public static String escapeHtmlText(String input) {
        if (input == null || input.isEmpty()) {
            return "";
        }
        StringBuilder sb = new StringBuilder(input.length() + 16);
        for (int i = 0; i < input.length(); i++) {
            char c = input.charAt(i);
            switch (c) {
                case '&' -> sb.append("&amp;");
                case '<' -> sb.append("&lt;");
                case '>' -> sb.append("&gt;");
                case '"' -> sb.append("&quot;");
                case '\'' -> sb.append("&#39;");
                default -> sb.append(c);
            }
        }
        return sb.toString();
    }

    public static String escapeHtmlAttribute(String input) {
        return decodeEntitiesOnce(input);
    }

    private static String decodeEntitiesOnce(String input) {
        if (input == null || input.isEmpty()) {
            return "";
        }
        return input
                .replace("&amp;", "&")
                .replace("&lt;", "<")
                .replace("&gt;", ">")
                .replace("&quot;", "\"")
                .replace("&#39;", "'");
    }

    private String escapeAttributeName(String name) {
        return name.replaceAll("[^a-zA-Z0-9_-]", "");
    }
}