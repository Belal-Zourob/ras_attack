package be.kuleuven.rsbd.vault.engine.sanitizer;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public class AstNode {

    public enum NodeType {
        DOCUMENT,
        ELEMENT,
        TEXT
    }

    private final NodeType type;
    private String tagName;
    private String textContent;
    private final Map<String, String> attributes = new LinkedHashMap<>();
    private final List<AstNode> children = new ArrayList<>();

    public AstNode(NodeType type, String tagName, String textContent) {
        this.type = type;
        this.tagName = tagName;
        this.textContent = textContent;
    }

    public static AstNode document() {
        return new AstNode(NodeType.DOCUMENT, "#document", null);
    }

    public static AstNode element(String tagName) {
        return new AstNode(NodeType.ELEMENT, tagName, null);
    }

    public static AstNode text(String content) {
        return new AstNode(NodeType.TEXT, null, content);
    }

    public NodeType getType() {
        return type;
    }

    public String getTagName() {
        return tagName;
    }

    public void setTagName(String tagName) {
        this.tagName = tagName;
    }

    public String getTextContent() {
        return textContent;
    }

    public void setTextContent(String textContent) {
        this.textContent = textContent;
    }

    public Map<String, String> getAttributes() {
        return attributes;
    }

    public List<AstNode> getChildren() {
        return children;
    }

    public void appendChild(AstNode child) {
        this.children.add(child);
    }
}
