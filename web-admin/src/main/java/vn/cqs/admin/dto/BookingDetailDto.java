package vn.cqs.admin.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import tools.jackson.databind.PropertyNamingStrategies;
import tools.jackson.databind.annotation.JsonNaming;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

@Getter
@Setter
@JsonIgnoreProperties(ignoreUnknown = true)
@JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
public class BookingDetailDto {

    private Long bookingId;
    private Long userId;
    private Long showtimeId;
    private Long promotionId;
    private Long orderCode;
    private BigDecimal originalPrice;
    private BigDecimal discountAmount;
    private BigDecimal totalPrice;
    private String status;
    private String paymentMethod;
    private String qrCode;
    private String checkoutUrl;
    private Instant expiresAt;
    private Instant paidAt;
    private Instant createdAt;

    private Instant startTime;
    private Instant endTime;
    private Long movieId;
    private String movieTitle;
    private String posterUrl;
    private String ageRating;
    private Integer durationMinutes;
    private String roomName;
    private Long cinemaId;
    private String cinemaName;
    private String cinemaAddress;

    private String fullName;
    private String email;

    private List<BookingSeatDto> seats;
    private List<BookingSnackDto> snacks;

    public boolean isPaid() {
        return "paid".equalsIgnoreCase(status);
    }

    public boolean isPending() {
        return "pending".equalsIgnoreCase(status);
    }
}
