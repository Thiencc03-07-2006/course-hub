package com.coursehub.util;

import com.coursehub.constant.AppConstants;
import org.springframework.web.multipart.MultipartFile;

import java.text.Normalizer;
import java.util.Arrays;
import java.util.UUID;
import java.util.regex.Pattern;

/**
 * Utility class for common operations across the application.
 */
public final class AppUtils {

    private AppUtils() {}

    /**
     * Generate a URL-friendly slug from a title.
     * Example: "Lập trình Java Spring Boot" -> "lap-trinh-java-spring-boot"
     */
    public static String toSlug(String title) {
        if (title == null) return "";
        String normalized = Normalizer.normalize(title, Normalizer.Form.NFD);
        String ascii = normalized.replaceAll("\\p{InCombiningDiacriticalMarks}+", "");
        // Map Vietnamese specific characters
        ascii = ascii.replace("đ", "d").replace("Đ", "d");
        return ascii.toLowerCase()
                .replaceAll("[^a-z0-9\\s-]", "")
                .replaceAll("\\s+", "-")
                .replaceAll("-+", "-")
                .replaceAll("^-|-$", "");
    }

    /**
     * Generate a unique slug by appending UUID if base slug already exists.
     */
    public static String toUniqueSlug(String title) {
        return toSlug(title) + "-" + UUID.randomUUID().toString().substring(0, 8);
    }

    /**
     * Validate file content type.
     */
    public static boolean isAllowedContentType(MultipartFile file, String[] allowedTypes) {
        return file != null && Arrays.asList(allowedTypes).contains(file.getContentType());
    }

    /**
     * Validate file size.
     */
    public static boolean isWithinSizeLimit(MultipartFile file, long maxBytes) {
        return file != null && file.getSize() <= maxBytes;
    }

    /**
     * Generate a unique S3 key for uploaded files.
     */
    public static String generateS3Key(String prefix, UUID userId, String originalFilename) {
        String ext = "";
        if (originalFilename != null && originalFilename.contains(".")) {
            ext = originalFilename.substring(originalFilename.lastIndexOf("."));
        }
        return prefix + userId.toString() + "/" + UUID.randomUUID() + ext;
    }

    /**
     * Mask email for logging/display (e.g., c***@gmail.com).
     */
    public static String maskEmail(String email) {
        if (email == null || !email.contains("@")) return "***";
        String[] parts = email.split("@");
        String local = parts[0];
        String domain = parts[1];
        if (local.length() <= 2) return local.charAt(0) + "***@" + domain;
        return local.charAt(0) + "***" + local.charAt(local.length() - 1) + "@" + domain;
    }

    /**
     * Validate file header magic bytes to prevent spoofed Content-Type uploads.
     * Supports categories: IMAGE, PDF, VIDEO.
     */
    public static boolean hasValidMagicBytes(MultipartFile file, String category) {
        if (file == null || file.isEmpty()) {
            return false;
        }
        try {
            byte[] header = new byte[12];
            int read = file.getInputStream().read(header);
            if (read < 4) {
                return false;
            }
            if ("IMAGE".equalsIgnoreCase(category)) {
                boolean isJpeg = (header[0] & 0xFF) == 0xFF && (header[1] & 0xFF) == 0xD8 && (header[2] & 0xFF) == 0xFF;
                boolean isPng = (header[0] & 0xFF) == 0x89 && header[1] == 0x50 && header[2] == 0x4E && header[3] == 0x47;
                boolean isGif = header[0] == 'G' && header[1] == 'I' && header[2] == 'F';
                boolean isWebp = read >= 12 && header[0] == 'R' && header[1] == 'I' && header[2] == 'F' && header[3] == 'F'
                        && header[8] == 'W' && header[9] == 'E' && header[10] == 'B' && header[11] == 'P';
                return isJpeg || isPng || isGif || isWebp;
            }
            if ("PDF".equalsIgnoreCase(category)) {
                return header[0] == '%' && header[1] == 'P' && header[2] == 'D' && header[3] == 'F';
            }
            if ("VIDEO".equalsIgnoreCase(category)) {
                boolean isMp4OrMov = read >= 8 && header[4] == 'f' && header[5] == 't' && header[6] == 'y' && header[7] == 'p';
                boolean isWebm = (header[0] & 0xFF) == 0x1A && (header[1] & 0xFF) == 0x45
                        && (header[2] & 0xFF) == 0xDF && (header[3] & 0xFF) == 0xA3;
                boolean isAvi = read >= 12 && header[0] == 'R' && header[1] == 'I' && header[2] == 'F' && header[3] == 'F'
                        && header[8] == 'A' && header[9] == 'V' && header[10] == 'I';
                return isMp4OrMov || isWebm || isAvi;
            }
            return false;
        } catch (java.io.IOException e) {
            return false;
        }
    }

    /**
     * Validate optional HTTP/HTTPS URLs to prevent javascript:/data:/vbscript: Stored XSS.
     * Null or blank values return true (optional fields).
     */
    public static boolean isSafeHttpUrl(String url) {
        if (url == null || url.isBlank()) {
            return true;
        }
        String trimmed = url.trim();
        try {
            java.net.URI uri = java.net.URI.create(trimmed);
            String scheme = uri.getScheme();
            return scheme != null
                    && ("http".equalsIgnoreCase(scheme) || "https".equalsIgnoreCase(scheme))
                    && uri.getHost() != null
                    && !uri.getHost().isBlank();
        } catch (IllegalArgumentException ex) {
            return false;
        }
    }

    public static int clampPage(int page) {
        return Math.max(page, 0);
    }

    public static int clampSize(int size) {
        return Math.min(Math.max(size, 1), AppConstants.MAX_PAGE_SIZE);
    }
}
