package be.kuleuven.rsbd.vault.engine.sanitizer;

import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Component
public class MathMacroExpander {

    private static final Pattern FORMULA_MACRO = Pattern.compile("\\[\\[formula:([^|\\]]+)(?:\\|([^\\]]*))?\\]\\]");

    public void expandMacros(AstNode node) {
        if (node.getType() == AstNode.NodeType.DOCUMENT || node.getType() == AstNode.NodeType.ELEMENT) {
            List<AstNode> updatedChildren = new ArrayList<>();
            for (AstNode child : node.getChildren()) {
                if (child.getType() == AstNode.NodeType.TEXT && child.getTextContent() != null) {
                    expandTextNode(child.getTextContent(), updatedChildren);
                } else {
                    expandMacros(child);
                    updatedChildren.add(child);
                }
            }
            node.getChildren().clear();
            node.getChildren().addAll(updatedChildren);
        }
    }

    private void expandTextNode(String text, List<AstNode> targetList) {
        Matcher matcher = FORMULA_MACRO.matcher(text);
        int lastEnd = 0;
        while (matcher.find()) {
            if (matcher.start() > lastEnd) {
                targetList.add(AstNode.text(text.substring(lastEnd, matcher.start())));
            }
            String expr = matcher.group(1).trim();
            String labelSpec = matcher.group(2) != null ? matcher.group(2).trim() : "math";

            AstNode span = AstNode.element("span");
            span.getAttributes().put("class", "vault-formula");
            span.getAttributes().put("data-label", labelSpec);
            span.appendChild(AstNode.text(expr));
            targetList.add(span);

            lastEnd = matcher.end();
        }
        if (lastEnd < text.length()) {
            targetList.add(AstNode.text(text.substring(lastEnd)));
        }
    }
}
