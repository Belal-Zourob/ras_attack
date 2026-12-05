package be.kuleuven.rsbd.vault.controller;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ControllerAdvice;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.servlet.ModelAndView;

import java.io.IOException;
import java.security.GeneralSecurityException;
import java.util.Map;

@ControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(SecurityException.class)
    public Object handleSecurityException(SecurityException ex, HttpServletRequest request) {
        if (isApiRequest(request)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("error", "Access denied", "detail", ex.getMessage()));
        }
        ModelAndView mav = new ModelAndView("error");
        mav.setStatus(HttpStatus.FORBIDDEN);
        mav.addObject("status", 403);
        mav.addObject("errorTitle", "Access Denied");
        mav.addObject("errorMessage", ex.getMessage());
        return mav;
    }

    @ExceptionHandler({IllegalArgumentException.class, GeneralSecurityException.class, IOException.class})
    public Object handleBadRequestExceptions(Exception ex, HttpServletRequest request) {
        String safeMessage = (ex instanceof IllegalArgumentException)
                ? ex.getMessage()
                : "The provided archive or credentials could not be verified.";
        if (isApiRequest(request)) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("error", "Invalid request", "detail", safeMessage));
        }
        ModelAndView mav = new ModelAndView("error");
        mav.setStatus(HttpStatus.BAD_REQUEST);
        mav.addObject("status", 400);
        mav.addObject("errorTitle", "Invalid Request");
        mav.addObject("errorMessage", safeMessage);
        return mav;
    }

    private boolean isApiRequest(HttpServletRequest request) {
        String uri = request.getRequestURI();
        String accept = request.getHeader("Accept");
        return (uri != null && uri.startsWith("/api/"))
                || (accept != null && accept.contains("application/json"));
    }
}
