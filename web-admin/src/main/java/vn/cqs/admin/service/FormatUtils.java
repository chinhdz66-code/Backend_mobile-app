package vn.cqs.admin.service;

import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.text.NumberFormat;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

@Component("fmt")
public class FormatUtils {

    private static final Locale VN = Locale.forLanguageTag("vi-VN");
    private static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final DateTimeFormatter DATE_FMT = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final DateTimeFormatter DATE_TIME_FMT = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");

    public String vnd(BigDecimal amount) {
        if (amount == null) {
            return "0 ₫";
        }
        NumberFormat nf = NumberFormat.getCurrencyInstance(VN);
        return nf.format(amount);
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
}
