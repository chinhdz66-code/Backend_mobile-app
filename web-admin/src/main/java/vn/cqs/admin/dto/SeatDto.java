package vn.cqs.admin.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import tools.jackson.databind.PropertyNamingStrategies;
import tools.jackson.databind.annotation.JsonNaming;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;

@Getter
@Setter
@JsonIgnoreProperties(ignoreUnknown = true)
@JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
public class SeatDto {

    private Long seatId;
    private String seatName;
    private String type;
    private BigDecimal price;

    @JsonProperty("is_booked")
    private Boolean booked;

    public boolean isBooked() {
        return Boolean.TRUE.equals(booked);
    }

    public boolean isSweetbox() {
        return "sweetbox".equalsIgnoreCase(type);
    }
}
