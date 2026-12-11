package vn.cqs.admin.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import tools.jackson.databind.PropertyNamingStrategies;
import tools.jackson.databind.annotation.JsonNaming;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;

@Getter
@Setter
@JsonIgnoreProperties(ignoreUnknown = true)
@JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
public class UserDto {

    private Long userId;
    private String fullName;
    private String email;
    private String phone;
    private String gender;
    private Instant dob;
    private String avatarUrl;
    private String role;

    @JsonProperty("is_active")
    private Integer activeFlag;

    public boolean isActive() {
        return activeFlag != null && activeFlag == 1;
    }

    public boolean isAdmin() {
        return role != null && role.equalsIgnoreCase("admin");
    }
}
