package vn.cqs.admin.service;

import tools.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.core.io.AbstractResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.multipart.MultipartFile;
import vn.cqs.admin.dto.ApiEnvelope;
import vn.cqs.admin.dto.BookingDetailDto;
import vn.cqs.admin.dto.BookingListResult;
import vn.cqs.admin.dto.CinemaDto;
import vn.cqs.admin.dto.CinemaShowtimeGroupDto;
import vn.cqs.admin.dto.LoginResult;
import vn.cqs.admin.dto.MovieDto;
import vn.cqs.admin.dto.OccupancyQuery;
import vn.cqs.admin.dto.OccupancyReportDto;
import vn.cqs.admin.dto.PromotionDto;
import vn.cqs.admin.dto.ReviewDto;
import vn.cqs.admin.dto.RoomDto;
import vn.cqs.admin.dto.RevenueQuery;
import vn.cqs.admin.dto.RevenueReportDto;
import vn.cqs.admin.dto.SeatMapDto;
import vn.cqs.admin.dto.ShowtimeDto;
import vn.cqs.admin.dto.SnackDto;
import vn.cqs.admin.dto.UserDto;

import java.io.IOException;
import java.io.InputStream;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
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

    public List<MovieDto> listAllMovies(String token) {
        ApiEnvelope<List<MovieDto>> response = get("/api/movies/all", token,
                new ParameterizedTypeReference<ApiEnvelope<List<MovieDto>>>() {
                });
        return unwrapList(response);
    }

    public MovieDto createMovie(Map<String, Object> payload, String token) {
        ApiEnvelope<MovieDto> response = post("/api/movies", payload, token,
                new ParameterizedTypeReference<ApiEnvelope<MovieDto>>() {
                });
        return response == null ? null : response.getDuLieu();
    }

    public String uploadMoviePoster(MultipartFile file, String token) {
        return uploadMovieMedia(
                "/api/movies/upload-poster",
                "poster",
                "poster_url",
                "poster.jpg",
                "ảnh poster",
                file,
                token
        );
    }

    public String uploadMovieTrailer(MultipartFile file, String token) {
        return uploadMovieMedia(
                "/api/movies/upload-trailer",
                "trailer",
                "trailer_url",
                "trailer.mp4",
                "video trailer",
                file,
                token
        );
    }

    private String uploadMovieMedia(
            String uri,
            String fieldName,
            String responseKey,
            String defaultFilename,
            String label,
            MultipartFile file,
            String token
    ) {
        if (file == null || file.isEmpty()) {
            throw new BackendApiException(400, "Vui lòng chọn file " + label + ".");
        }
        try {
            String originalFilename = file.getOriginalFilename();
            Resource resource = (originalFilename != null && !originalFilename.isBlank())
                    ? file.getResource()
                    : new AbstractResource() {
                        @Override
                        public String getDescription() {
                            return "Uploaded file [" + defaultFilename + "]";
                        }

                        @Override
                        public String getFilename() {
                            return defaultFilename;
                        }

                        @Override
                        public long contentLength() {
                            return file.getSize();
                        }

                        @Override
                        public InputStream getInputStream() throws IOException {
                            return file.getInputStream();
                        }
                    };

            HttpHeaders fileHeaders = new HttpHeaders();
            MediaType fileMediaType = MediaType.APPLICATION_OCTET_STREAM;
            if (file.getContentType() != null && !file.getContentType().isBlank()) {
                try {
                    fileMediaType = MediaType.parseMediaType(file.getContentType());
                } catch (Exception ignored) {
                    // Giữ MediaType mặc định nếu Content-Type không hợp lệ
                }
            }
            fileHeaders.setContentType(fileMediaType);

            MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
            body.add(fieldName, new HttpEntity<>(resource, fileHeaders));

            RestClient.RequestBodySpec spec = backendRestClient.post()
                    .uri(uri)
                    .contentType(MediaType.MULTIPART_FORM_DATA);
            if (token != null && !token.isBlank()) {
                spec = spec.header("Authorization", "Bearer " + token);
            }

            ApiEnvelope<Map<String, Object>> response = spec.body(body)
                    .retrieve()
                    .body(new ParameterizedTypeReference<ApiEnvelope<Map<String, Object>>>() {
                    });

            if (response != null && response.getDuLieu() != null) {
                Object url = response.getDuLieu().get(responseKey);
                if (url != null && !String.valueOf(url).isBlank()) {
                    return String.valueOf(url);
                }
            }
            throw new BackendApiException(502, "Backend không trả về URL " + label + " sau khi tải lên.");
        } catch (RestClientResponseException ex) {
            throw new BackendApiException(ex.getStatusCode().value(), extractMessage(ex));
        }
    }

    public MovieDto updateMovie(long movieId, Map<String, Object> payload, String token) {
        ApiEnvelope<MovieDto> response = put("/api/movies/" + movieId, payload, token,
                new ParameterizedTypeReference<ApiEnvelope<MovieDto>>() {
                });
        return response == null ? null : response.getDuLieu();
    }

    public void deleteMovie(long movieId, String token) {
        delete("/api/movies/" + movieId, token);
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

    public void banUser(long userId, String token) {
        put("/api/users/" + userId + "/ban", Map.of(), token,
                new ParameterizedTypeReference<ApiEnvelope<Object>>() {
                });
    }

    public void unbanUser(long userId, String token) {
        put("/api/users/" + userId + "/unban", Map.of(), token,
                new ParameterizedTypeReference<ApiEnvelope<Object>>() {
                });
    }

    public UserDto createUser(Map<String, Object> payload, String token) {
        ApiEnvelope<UserDto> response = post("/api/users/create", payload, token,
                new ParameterizedTypeReference<ApiEnvelope<UserDto>>() {
                });
        return response == null ? null : response.getDuLieu();
    }

    public UserDto updateUser(long userId, Map<String, Object> payload, String token) {
        ApiEnvelope<UserDto> response = put("/api/users/" + userId + "/update", payload, token,
                new ParameterizedTypeReference<ApiEnvelope<UserDto>>() {
                });
        return response == null ? null : response.getDuLieu();
    }

    public void deleteUser(long userId, String token) {
        delete("/api/users/" + userId, token);
    }

    public List<ReviewDto> listReviews(long movieId) {
        ApiEnvelope<List<ReviewDto>> response = get("/api/reviews/movie/" + movieId, null,
                new ParameterizedTypeReference<ApiEnvelope<List<ReviewDto>>>() {
                });
        return unwrapList(response);
    }

    public List<ReviewDto> listAllReviews(String token) {
        ApiEnvelope<List<ReviewDto>> response = get("/api/reviews", token,
                new ParameterizedTypeReference<ApiEnvelope<List<ReviewDto>>>() {
                });
        return unwrapList(response);
    }

    public ReviewDto updateReview(long reviewId, Map<String, Object> payload, String token) {
        ApiEnvelope<ReviewDto> response = put("/api/reviews/" + reviewId, payload, token,
                new ParameterizedTypeReference<ApiEnvelope<ReviewDto>>() {
                });
        return response == null ? null : response.getDuLieu();
    }

    public void deleteReview(long reviewId, String token) {
        delete("/api/reviews/" + reviewId, token);
    }

    public List<CinemaDto> listCinemas() {
        ApiEnvelope<List<CinemaDto>> response = get("/api/cinemas", null,
                new ParameterizedTypeReference<ApiEnvelope<List<CinemaDto>>>() {
                });
        return unwrapList(response);
    }

    public CinemaDto getCinema(long cinemaId) {
        ApiEnvelope<CinemaDto> response = get("/api/cinemas/" + cinemaId, null,
                new ParameterizedTypeReference<ApiEnvelope<CinemaDto>>() {
                });
        return response == null ? null : response.getDuLieu();
    }

    public CinemaDto createCinema(Map<String, Object> payload, String token) {
        ApiEnvelope<CinemaDto> response = post("/api/cinemas", payload, token,
                new ParameterizedTypeReference<ApiEnvelope<CinemaDto>>() {
                });
        return response == null ? null : response.getDuLieu();
    }

    public CinemaDto updateCinema(long cinemaId, Map<String, Object> payload, String token) {
        ApiEnvelope<CinemaDto> response = put("/api/cinemas/" + cinemaId, payload, token,
                new ParameterizedTypeReference<ApiEnvelope<CinemaDto>>() {
                });
        return response == null ? null : response.getDuLieu();
    }

    public void deleteCinema(long cinemaId, String token) {
        delete("/api/cinemas/" + cinemaId, token);
    }

    public List<CinemaShowtimeGroupDto> listShowtimes(String date, Long cinemaId, String keyword) {
        StringBuilder uri = new StringBuilder("/api/showtimes?");
        if (date != null && !date.isBlank()) {
            uri.append("date=").append(encode(date)).append("&");
        }
        if (cinemaId != null) {
            uri.append("cinema_id=").append(cinemaId).append("&");
        }
        if (keyword != null && !keyword.isBlank()) {
            uri.append("keyword=").append(encode(keyword)).append("&");
        }
        ApiEnvelope<Object> response = get(uri.toString(), null,
                new ParameterizedTypeReference<ApiEnvelope<Object>>() {
                });
        return normalizeShowtimeGroups(response == null ? null : response.getDuLieu(), cinemaId);
    }

    public List<RoomDto> listRooms() {
        ApiEnvelope<List<RoomDto>> response = get("/api/showtimes/rooms", null,
                new ParameterizedTypeReference<ApiEnvelope<List<RoomDto>>>() {
                });
        return unwrapList(response);
    }

    public List<ShowtimeDto> listAllShowtimes(String token) {
        ApiEnvelope<List<ShowtimeDto>> response = get("/api/showtimes/all", token,
                new ParameterizedTypeReference<ApiEnvelope<List<ShowtimeDto>>>() {
                });
        return unwrapList(response);
    }

    public ShowtimeDto createShowtime(Map<String, Object> payload, String token) {
        ApiEnvelope<ShowtimeDto> response = post("/api/showtimes", payload, token,
                new ParameterizedTypeReference<ApiEnvelope<ShowtimeDto>>() {
                });
        return response == null ? null : response.getDuLieu();
    }

    public ShowtimeDto updateShowtime(long showtimeId, Map<String, Object> payload, String token) {
        ApiEnvelope<ShowtimeDto> response = put("/api/showtimes/" + showtimeId, payload, token,
                new ParameterizedTypeReference<ApiEnvelope<ShowtimeDto>>() {
                });
        return response == null ? null : response.getDuLieu();
    }

    public void deleteShowtime(long showtimeId, String token) {
        delete("/api/showtimes/" + showtimeId, token);
    }

    private List<CinemaShowtimeGroupDto> normalizeShowtimeGroups(Object data, Long cinemaId) {
        if (!(data instanceof List<?> list)) {
            return List.of();
        }

        CinemaDto selectedCinema = null;
        if (cinemaId != null) {
            try {
                selectedCinema = getCinema(cinemaId);
            } catch (Exception ignored) {
                // Không lấy được tên rạp thì vẫn hiển thị lịch chiếu
            }
        }

        List<CinemaShowtimeGroupDto> groups = new ArrayList<>();
        CinemaShowtimeGroupDto movieGroup = null;

        for (Object item : list) {
            if (!(item instanceof Map<?, ?> raw)) {
                continue;
            }
            Map<String, Object> map = stringKeyMap(raw);
            if (map.get("cinema_id") != null) {
                CinemaShowtimeGroupDto group = new CinemaShowtimeGroupDto();
                group.setCinemaId(toLong(map.get("cinema_id")));
                group.setCinemaName(asString(map.get("cinema_name")));
                group.setCinemaAddress(asString(map.get("cinema_address")));
                group.setShowtimes(convertShowtimes(map.get("showtimes"), null, selectedCinema));
                groups.add(group);
            } else if (map.get("movie_id") != null) {
                if (movieGroup == null) {
                    movieGroup = new CinemaShowtimeGroupDto();
                    if (selectedCinema != null) {
                        movieGroup.setCinemaId(selectedCinema.getCinemaId());
                        movieGroup.setCinemaName(selectedCinema.getName());
                        movieGroup.setCinemaAddress(selectedCinema.getAddress());
                    } else {
                        movieGroup.setCinemaId(cinemaId);
                    }
                    movieGroup.setShowtimes(new ArrayList<>());
                }
                movieGroup.getShowtimes().addAll(convertShowtimes(map.get("showtimes"), map, selectedCinema));
            }
        }

        if (movieGroup != null) {
            groups.add(movieGroup);
        }
        return groups;
    }

    private List<ShowtimeDto> convertShowtimes(Object data, Map<String, Object> movieData, CinemaDto cinema) {
        List<ShowtimeDto> rows = new ArrayList<>();
        if (!(data instanceof List<?> list)) {
            return rows;
        }
        Map<String, Object> cinemaMap = new LinkedHashMap<>();
        if (cinema != null) {
            cinemaMap.put("cinema_id", cinema.getCinemaId());
            cinemaMap.put("cinema_name", cinema.getName());
            cinemaMap.put("cinema_address", cinema.getAddress());
        }
        for (Object item : list) {
            if (!(item instanceof Map<?, ?> raw)) {
                continue;
            }
            Map<String, Object> map = stringKeyMap(raw);
            if (movieData != null) {
                copyIfAbsent(map, movieData, "movie_id");
                copyIfAbsent(map, movieData, "movie_title");
                copyIfAbsent(map, movieData, "poster_url");
                copyIfAbsent(map, movieData, "genre");
                copyIfAbsent(map, movieData, "age_rating");
                copyIfAbsent(map, movieData, "duration_minutes");
            }
            if (!cinemaMap.isEmpty()) {
                copyIfAbsent(map, cinemaMap, "cinema_id");
                copyIfAbsent(map, cinemaMap, "cinema_name");
                copyIfAbsent(map, cinemaMap, "cinema_address");
            }
            rows.add(objectMapper.convertValue(map, ShowtimeDto.class));
        }
        return rows;
    }

    private void copyIfAbsent(Map<String, Object> target, Map<String, Object> source, String key) {
        if (target.get(key) == null) {
            Object value = source.get(key);
            if (value != null) {
                target.put(key, value);
            }
        }
    }

    private String asString(Object value) {
        return value == null ? null : String.valueOf(value);
    }

    private Long toLong(Object value) {
        if (value instanceof Number number) {
            return number.longValue();
        }
        if (value instanceof String str && str.matches("\\d+")) {
            try {
                return Long.parseLong(str);
            } catch (NumberFormatException ignored) {
                return null;
            }
        }
        return null;
    }

    public SeatMapDto getSeatMap(long showtimeId) {
        ApiEnvelope<SeatMapDto> response = get("/api/showtimes/" + showtimeId + "/seats", null,
                new ParameterizedTypeReference<ApiEnvelope<SeatMapDto>>() {
                });
        return response == null ? null : response.getDuLieu();
    }

    public List<SnackDto> listSnacks() {
        ApiEnvelope<List<SnackDto>> response = get("/api/snacks", null,
                new ParameterizedTypeReference<ApiEnvelope<List<SnackDto>>>() {
                });
        return unwrapList(response);
    }

    public SnackDto createSnack(Map<String, Object> payload, String token) {
        ApiEnvelope<SnackDto> response = post("/api/snacks", payload, token,
                new ParameterizedTypeReference<ApiEnvelope<SnackDto>>() {
                });
        return response == null ? null : response.getDuLieu();
    }

    public SnackDto updateSnack(long snackId, Map<String, Object> payload, String token) {
        ApiEnvelope<SnackDto> response = put("/api/snacks/" + snackId, payload, token,
                new ParameterizedTypeReference<ApiEnvelope<SnackDto>>() {
                });
        return response == null ? null : response.getDuLieu();
    }

    public void deleteSnack(long snackId, String token) {
        delete("/api/snacks/" + snackId, token);
    }

    public List<PromotionDto> listPromotions() {
        ApiEnvelope<List<PromotionDto>> response = get("/api/promotions", null,
                new ParameterizedTypeReference<ApiEnvelope<List<PromotionDto>>>() {
                });
        return unwrapList(response);
    }

    public List<PromotionDto> listAllPromotions(String token) {
        ApiEnvelope<List<PromotionDto>> response = get("/api/promotions/all", token,
                new ParameterizedTypeReference<ApiEnvelope<List<PromotionDto>>>() {
                });
        return unwrapList(response);
    }

    public PromotionDto createPromotion(Map<String, Object> payload, String token) {
        ApiEnvelope<PromotionDto> response = post("/api/promotions", payload, token,
                new ParameterizedTypeReference<ApiEnvelope<PromotionDto>>() {
                });
        return response == null ? null : response.getDuLieu();
    }

    public PromotionDto updatePromotion(long promotionId, Map<String, Object> payload, String token) {
        ApiEnvelope<PromotionDto> response = put("/api/promotions/" + promotionId, payload, token,
                new ParameterizedTypeReference<ApiEnvelope<PromotionDto>>() {
                });
        return response == null ? null : response.getDuLieu();
    }

    public void deletePromotion(long promotionId, String token) {
        delete("/api/promotions/" + promotionId, token);
    }

    public RevenueReportDto getRevenue(RevenueQuery query, String token) {
        StringBuilder uri = new StringBuilder("/api/bookings/revenue?mode=").append(encode(query.mode()));
        if (query.date() != null) {
            uri.append("&date=").append(encode(query.date()));
        }
        if (query.month() != null) {
            uri.append("&month=").append(encode(query.month()));
        }
        if (query.year() != null) {
            uri.append("&year=").append(encode(query.year()));
        }
        if (query.monthNum() != null) {
            uri.append("&month_num=").append(query.monthNum());
        }
        if (query.day() != null) {
            uri.append("&day=").append(query.day());
        }
        ApiEnvelope<RevenueReportDto> response = get(uri.toString(), token,
                new ParameterizedTypeReference<ApiEnvelope<RevenueReportDto>>() {
                });
        return response == null ? null : response.getDuLieu();
    }

    public OccupancyReportDto getOccupancy(OccupancyQuery query, String token) {
        StringBuilder uri = new StringBuilder("/api/showtimes/occupancy?mode=").append(encode(query.mode()));
        if (query.date() != null) {
            uri.append("&date=").append(encode(query.date()));
        }
        if (query.month() != null) {
            uri.append("&month=").append(encode(query.month()));
        }
        if (query.year() != null) {
            uri.append("&year=").append(encode(query.year()));
        }
        if (query.cinemaId() != null) {
            uri.append("&cinema_id=").append(query.cinemaId());
        }
        ApiEnvelope<OccupancyReportDto> response = get(uri.toString(), token,
                new ParameterizedTypeReference<ApiEnvelope<OccupancyReportDto>>() {
                });
        return response == null ? null : response.getDuLieu();
    }

    public void cancelBookingAdmin(long bookingId, String token) {
        delete("/api/bookings/" + bookingId + "/cancel", token);
    }

    public BookingDetailDto getBooking(long bookingId, String token) {
        ApiEnvelope<BookingDetailDto> response = get("/api/bookings/" + bookingId, token,
                new ParameterizedTypeReference<ApiEnvelope<BookingDetailDto>>() {
                });
        return response == null ? null : response.getDuLieu();
    }

    private String encode(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8);
    }

    public List<Map<String, Object>> listBookings(String token) {
        BookingListResult res = listBookings(token, null, 1, 100);
        return res == null || res.getBookings() == null ? List.of() : res.getBookings();
    }

    public BookingListResult listBookings(String token, String status, Integer page, Integer limit) {
        StringBuilder uri = new StringBuilder("/api/bookings/all?");
        if (status != null && !status.isBlank()) {
            uri.append("status=").append(encode(status)).append("&");
        }
        if (page != null && page > 1) {
            uri.append("page=").append(page).append("&");
        }
        if (limit != null && limit > 0) {
            uri.append("limit=").append(limit).append("&");
        }
        ApiEnvelope<BookingListResult> response = get(uri.toString(), token,
                new ParameterizedTypeReference<ApiEnvelope<BookingListResult>>() {
                });
        return response == null ? null : response.getDuLieu();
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

    private <T> ApiEnvelope<T> post(String uri, Object body, String token,
                                    ParameterizedTypeReference<ApiEnvelope<T>> type) {
        try {
            RestClient.RequestBodySpec spec = backendRestClient.post()
                    .uri(uri)
                    .contentType(MediaType.APPLICATION_JSON);
            if (token != null && !token.isBlank()) {
                spec = spec.header("Authorization", "Bearer " + token);
            }
            return spec.body(body).retrieve().body(type);
        } catch (RestClientResponseException ex) {
            throw new BackendApiException(ex.getStatusCode().value(), extractMessage(ex));
        }
    }

    private <T> ApiEnvelope<T> put(String uri, Object body, String token,
                                   ParameterizedTypeReference<ApiEnvelope<T>> type) {
        try {
            RestClient.RequestBodySpec spec = backendRestClient.put()
                    .uri(uri)
                    .contentType(MediaType.APPLICATION_JSON);
            if (token != null && !token.isBlank()) {
                spec = spec.header("Authorization", "Bearer " + token);
            }
            return spec.body(body).retrieve().body(type);
        } catch (RestClientResponseException ex) {
            throw new BackendApiException(ex.getStatusCode().value(), extractMessage(ex));
        }
    }

    private void delete(String uri, String token) {
        try {
            RestClient.RequestHeadersSpec<?> spec = backendRestClient.delete().uri(uri);
            if (token != null && !token.isBlank()) {
                spec = spec.header("Authorization", "Bearer " + token);
            }
            spec.retrieve().toBodilessEntity();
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
