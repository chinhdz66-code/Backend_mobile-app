package vn.cqs.admin.service;

import tools.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;
import vn.cqs.admin.dto.ApiEnvelope;
import vn.cqs.admin.dto.LoginResult;
import vn.cqs.admin.dto.MovieDto;
import vn.cqs.admin.dto.ReviewDto;
import vn.cqs.admin.dto.UserDto;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class BackendApiClient {

    private static final List<String> LIST_KEYS =
            List.of("content", "items", "records", "data", "bookings", "list", "results", "rows", "duLieu");

    private final RestClient backendRestClient;
    private final ObjectMapper objectMapper;

    public LoginResult login(String email, String password) {
        try {
            ApiEnvelope<UserDto> response = backendRestClient.post()
                    .uri("/api/users/login")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of("email", email, "password", password))
                    .retrieve()
                    .body(new ParameterizedTypeReference<ApiEnvelope<UserDto>>() {
                    });

            if (response == null || response.getToken() == null || response.getDuLieu() == null) {
                throw new BackendApiException(502, "Phản hồi đăng nhập từ backend không hợp lệ.");
            }
            return new LoginResult(response.getToken(), response.getDuLieu());
        } catch (RestClientResponseException ex) {
            throw new BackendApiException(ex.getStatusCode().value(), extractMessage(ex));
        }
    }

    public List<MovieDto> listMovies() {
        ApiEnvelope<List<MovieDto>> response = get("/api/movies/filter", null,
                new ParameterizedTypeReference<ApiEnvelope<List<MovieDto>>>() {
                });
        return unwrapList(response);
    }

    public MovieDto getMovie(long movieId) {
        ApiEnvelope<MovieDto> response = get("/api/movies/" + movieId, null,
                new ParameterizedTypeReference<ApiEnvelope<MovieDto>>() {
                });
        return response == null ? null : response.getDuLieu();
    }

    public List<UserDto> listUsers(String token) {
        ApiEnvelope<List<UserDto>> response = get("/api/users", token,
                new ParameterizedTypeReference<ApiEnvelope<List<UserDto>>>() {
                });
        return unwrapList(response);
    }

    public List<ReviewDto> listReviews(long movieId) {
        ApiEnvelope<List<ReviewDto>> response = get("/api/reviews/movie/" + movieId, null,
                new ParameterizedTypeReference<ApiEnvelope<List<ReviewDto>>>() {
                });
        return unwrapList(response);
    }

    public List<Map<String, Object>> listBookings(String token) {
        ApiEnvelope<Object> response = get("/api/bookings/all", token,
                new ParameterizedTypeReference<ApiEnvelope<Object>>() {
                });
        return normalizeBookings(response == null ? null : response.getDuLieu());
    }

    private <T> ApiEnvelope<T> get(String uri, String token,
                                   ParameterizedTypeReference<ApiEnvelope<T>> type) {
        try {
            RestClient.RequestHeadersSpec<?> spec = backendRestClient.get().uri(uri);
            if (token != null && !token.isBlank()) {
                spec = spec.header("Authorization", "Bearer " + token);
            }
            return spec.retrieve().body(type);
        } catch (RestClientResponseException ex) {
            throw new BackendApiException(ex.getStatusCode().value(), extractMessage(ex));
        }
    }

    private <T> List<T> unwrapList(ApiEnvelope<List<T>> response) {
        return response == null || response.getDuLieu() == null ? List.of() : response.getDuLieu();
    }

    private List<Map<String, Object>> normalizeBookings(Object data) {
        if (data instanceof List<?> list) {
            List<Map<String, Object>> rows = new ArrayList<>();
            for (Object item : list) {
                if (item instanceof Map<?, ?> map) {
                    rows.add(stringKeyMap(map));
                }
            }
            return rows;
        }
        if (data instanceof Map<?, ?> map) {
            for (String key : LIST_KEYS) {
                Object nested = map.get(key);
                if (nested instanceof List<?> || nested instanceof Map<?, ?>) {
                    List<Map<String, Object>> rows = normalizeBookings(nested);
                    if (!rows.isEmpty()) {
                        return rows;
                    }
                }
            }
        }
        return List.of();
    }

    private Map<String, Object> stringKeyMap(Map<?, ?> map) {
        Map<String, Object> out = new LinkedHashMap<>();
        for (Map.Entry<?, ?> entry : map.entrySet()) {
            out.put(String.valueOf(entry.getKey()), entry.getValue());
        }
        return out;
    }

    private String extractMessage(RestClientResponseException ex) {
        String body = ex.getResponseBodyAsString();
        if (body != null && !body.isBlank()) {
            try {
                ApiEnvelope<?> parsed = objectMapper.readValue(body, ApiEnvelope.class);
                if (parsed.getThongBao() != null && !parsed.getThongBao().isBlank()) {
                    return parsed.getThongBao();
                }
                if (parsed.getChiTiet() != null && !parsed.getChiTiet().isBlank()) {
                    return parsed.getChiTiet();
                }
            } catch (Exception ignored) {
                // Body không phải JSON theo format mong đợi
            }
        }
        return "Backend trả lỗi " + ex.getStatusCode().value();
    }
}
