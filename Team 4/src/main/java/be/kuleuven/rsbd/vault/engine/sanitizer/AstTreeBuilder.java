package be.kuleuven.rsbd.vault.engine.sanitizer;

import org.springframework.stereotype.Component;

import java.util.ArrayDeque;
import java.util.Deque;
import java.util.List;
import java.util.Set;

@Component
public class AstTreeBuilder {

    private static final Set<String> VOID_TAGS = Set.of("br", "hr");
    private final HtmlTokenStream tokenStream;

    public AstTreeBuilder(HtmlTokenStream tokenStream) {
        this.tokenStream = tokenStream;
    }

    public AstNode parseToAst(String rawMarkdownAndHtml) {
        AstNode root = AstNode.document();
        if (rawMarkdownAndHtml == null || rawMarkdownAndHtml.isEmpty()) {
            return root;
        }

        List<HtmlTokenStream.HtmlToken> tokens = tokenStream.tokenize(rawMarkdownAndHtml);
        Deque<AstNode> stack = new ArrayDeque<>();
        stack.push(root);

        for (HtmlTokenStream.HtmlToken token : tokens) {
            AstNode currentParent = stack.peek();
            if (!token.isTag()) {
                currentParent.appendChild(AstNode.text(token.rawText()));
                continue;
            }
            if (token.isClosing()) {
                if (stack.size() > 1 && token.tagName().equals(stack.peek().getTagName())) {
                    stack.pop();
                }
                continue;
            }
            AstNode el = AstNode.element(token.tagName());
            el.getAttributes().putAll(token.attributes());
            currentParent.appendChild(el);
            if (!VOID_TAGS.contains(token.tagName())) {
                stack.push(el);
            }
        }
        return root;
    }
}
