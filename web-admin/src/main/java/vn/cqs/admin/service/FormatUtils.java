package vn.cqs.admin.service;

import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.text.NumberFormat;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

@Component("fmt")
public class FormatUtils {

    private static final Locale VN = Locale.forLanguageTag("vi-VN");
    private static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final DateTimeFormatter DATE_FMT = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final DateTimeFormatter DATE_TIME_FMT = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");
    private static final DateTimeFormatter MYSQL_DATE_TIME_FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");
    private static final DateTimeFormatter TIME_FMT = DateTimeFormatter.ofPattern("HH:mm");
    private static final DateTimeFormatter WEEKDAY_FMT = DateTimeFormatter.ofPattern("EEEE", VN);

    public String vnd(BigDecimal amount) {
        if (amount == null) {
            return "0 ₫";
        }
        NumberFormat nf = NumberFormat.getCurrencyInstance(VN);
        return nf.format(amount);
    }

    public String vnd(Object amount) {
        if (amount == null) {
            return "0 ₫";
        }
        if (amount instanceof BigDecimal bd) {
            return vnd(bd);
        }
        if (amount instanceof Number num) {
            return vnd(new BigDecimal(num.toString()));
        }
        String str = amount.toString().trim();
        if (str.isEmpty()) {
            return "0 ₫";
        }
        try {
            return vnd(new BigDecimal(str));
        } catch (NumberFormatException ex) {
            return str;
        }
    }

    public String date(LocalDate date) {
        return date == null ? "—" : date.format(DATE_FMT);
    }

    public String dateTime(LocalDateTime value) {
        return value == null ? "—" : value.format(DATE_TIME_FMT);
    }

    public String date(Instant value) {
        return value == null ? "—" : date(value.atZone(ZONE).toLocalDate());
    }

    public String dateTime(Instant value) {
        return value == null ? "—" : dateTime(LocalDateTime.ofInstant(value, ZONE));
    }

    public String dateTime(Object value) {
        if (value == null) {
            return "—";
        }
        if (value instanceof Instant instant) {
            return dateTime(instant);
        }
        if (value instanceof LocalDateTime ldt) {
            return dateTime(ldt);
        }
        String str = value.toString().trim();
        if (str.isEmpty()) {
            return "—";
        }
        try {
            return dateTime(Instant.parse(str));
        } catch (Exception ignored) {
        }
        try {
            return dateTime(OffsetDateTime.parse(str).toInstant());
        } catch (Exception ignored) {
        }
        try {
            return dateTime(LocalDateTime.parse(str));
        } catch (Exception ignored) {
        }
        try {
            return dateTime(LocalDateTime.parse(str, MYSQL_DATE_TIME_FMT));
        } catch (Exception ignored) {
        }
        return str;
    }

    public String time(Instant value) {
        return value == null ? "—" : value.atZone(ZONE).toLocalTime().format(TIME_FMT);
    }

    public String weekday(Instant value) {
        return value == null ? "—" : value.atZone(ZONE).format(WEEKDAY_FMT);
    }

    public String isoDate(String value) {
        if (value == null || value.isBlank()) {
            return "—";
        }
        try {
            return LocalDate.parse(value.trim()).format(DATE_FMT);
        } catch (Exception ex) {
            return value;
        }
    }
}
