package vn.cqs.admin.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;
import org.springframework.web.bind.annotation.ResponseBody;
import vn.cqs.admin.dto.CinemaDto;
import vn.cqs.admin.dto.CinemaShowtimeGroupDto;
import vn.cqs.admin.dto.MovieDto;
import vn.cqs.admin.dto.RoomDto;
import vn.cqs.admin.dto.SeatMapDto;
import vn.cqs.admin.dto.ShowtimeDto;
import vn.cqs.admin.security.CurrentUser;
import vn.cqs.admin.service.BackendApiClient;

import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.Map;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@Controller
@RequiredArgsConstructor
public class ShowtimesController {

    private static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    private final BackendApiClient apiClient;

    @GetMapping("/showtimes")
    public String list(
            @RequestParam(value = "date", required = false) String date,
            @RequestParam(value = "cinema", required = false) Long cinemaId,
            @RequestParam(value = "q", required = false) String keyword,
            Model model
    ) {
        LocalDate selected = parseDate(date);
        String dateParam = selected.toString();

        List<CinemaDto> cinemas = List.of();
        try {
            cinemas = apiClient.listCinemas();
        } catch (Exception ignored) {
            // Vẫn hiển thị lịch chiếu dù không tải được bộ lọc rạp
        }

        List<CinemaShowtimeGroupDto> groups = List.of();
        try {
            groups = filterByKeyword(apiClient.listShowtimes(dateParam, cinemaId, null), keyword);
        } catch (Exception ex) {
            model.addAttribute("error", "Không tải được lịch chiếu: " + ex.getMessage());
        }

        int totalShowtimes = 0;
        Set<Long> movieIds = new HashSet<>();
        Set<Long> roomIds = new HashSet<>();
        for (CinemaShowtimeGroupDto group : groups) {
            if (group.getShowtimes() == null) {
                continue;
            }
            for (ShowtimeDto showtime : group.getShowtimes()) {
                totalShowtimes++;
                if (showtime.getMovieId() != null) {
                    movieIds.add(showtime.getMovieId());
                }
                if (showtime.getRoomId() != null) {
                    roomIds.add(showtime.getRoomId());
                }
            }
        }

        // Danh sách phim + phòng cho dropdown trong modal Thêm/Sửa suất chiếu
        List<MovieDto> movies = List.of();
        try {
            movies = apiClient.listMovies();
        } catch (Exception ignored) {
            // Vẫn hiển thị trang dù không tải được danh sách phim
        }

        List<RoomDto> rooms = List.of();
        try {
            rooms = apiClient.listRooms();
        } catch (Exception ignored) {
            // Vẫn hiển thị trang dù không tải được danh sách phòng
        }

        model.addAttribute("movies", movies);
        model.addAttribute("rooms", rooms);
        model.addAttribute("groups", groups);
        model.addAttribute("cinemas", cinemas);
        model.addAttribute("dateParam", dateParam);
        model.addAttribute("cinemaFilter", cinemaId);
        model.addAttribute("q", keyword == null ? "" : keyword);
        model.addAttribute("totalShowtimes", totalShowtimes);
        model.addAttribute("totalMovies", movieIds.size());
        model.addAttribute("totalRooms", roomIds.size());
        model.addAttribute("today", LocalDate.now(ZONE).toString());
        return "showtimes";
    }

    @GetMapping("/showtimes/{showtimeId}/seats")
    @ResponseBody
    public ResponseEntity<?> seats(@PathVariable Long showtimeId) {
        try {
            SeatMapDto seatMap = apiClient.getSeatMap(showtimeId);
            if (seatMap == null) {
                return ResponseEntity.notFound().build();
            }
            return ResponseEntity.ok(seatMap);
        } catch (Exception ex) {
            return ResponseEntity.badRequest().body(java.util.Map.of("error", ex.getMessage()));
        }
    }

    @PostMapping("/showtimes/create")
    public String createShowtime(
            @RequestParam("movie_id") Long movieId,
            @RequestParam("room_id") Long roomId,
            @RequestParam("start_time") String startTime,
            @RequestParam("end_time") String endTime,
            @RequestParam("base_price") BigDecimal basePrice,
            @RequestParam("member_price") BigDecimal memberPrice,
            RedirectAttributes redirectAttributes
    ) {
        String token = CurrentUser.token();
        if (token == null) {
            redirectAttributes.addFlashAttribute("error", "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.");
            return "redirect:/showtimes";
        }
        try {
            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("movie_id", movieId);
            payload.put("room_id", roomId);
            payload.put("start_time", startTime);
            payload.put("end_time", endTime);
            payload.put("base_price", basePrice);
            payload.put("member_price", memberPrice);
            apiClient.createShowtime(payload, token);
            redirectAttributes.addFlashAttribute("success", "Đã tạo suất chiếu");
        } catch (Exception ex) {
            redirectAttributes.addFlashAttribute("error", "Tạo suất chiếu thất bại: " + ex.getMessage());
        }
        return "redirect:/showtimes";
    }

    @PostMapping("/showtimes/{id}/update")
    public String updateShowtime(
            @PathVariable("id") long id,
            @RequestParam("movie_id") Long movieId,
            @RequestParam("room_id") Long roomId,
            @RequestParam("start_time") String startTime,
            @RequestParam("end_time") String endTime,
            @RequestParam("base_price") BigDecimal basePrice,
            @RequestParam("member_price") BigDecimal memberPrice,
            RedirectAttributes redirectAttributes
    ) {
        String token = CurrentUser.token();
        if (token == null) {
            redirectAttributes.addFlashAttribute("error", "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.");
            return "redirect:/showtimes";
        }
        try {
            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("movie_id", movieId);
            payload.put("room_id", roomId);
            payload.put("start_time", startTime);
            payload.put("end_time", endTime);
            payload.put("base_price", basePrice);
            payload.put("member_price", memberPrice);
            apiClient.updateShowtime(id, payload, token);
            redirectAttributes.addFlashAttribute("success", "Đã cập nhật suất chiếu");
        } catch (Exception ex) {
            redirectAttributes.addFlashAttribute("error", "Cập nhật suất chiếu thất bại: " + ex.getMessage());
        }
        return "redirect:/showtimes";
    }

    @PostMapping("/showtimes/{id}/delete")
    public String deleteShowtime(@PathVariable("id") long id, RedirectAttributes redirectAttributes) {
        String token = CurrentUser.token();
        if (token == null) {
            redirectAttributes.addFlashAttribute("error", "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.");
            return "redirect:/showtimes";
        }
        try {
            apiClient.deleteShowtime(id, token);
            redirectAttributes.addFlashAttribute("success", "Đã xóa suất chiếu #" + id);
        } catch (Exception ex) {
            redirectAttributes.addFlashAttribute("error", "Xóa suất chiếu thất bại: " + ex.getMessage());
        }
        return "redirect:/showtimes";
    }

    private LocalDate parseDate(String value) {
        LocalDate now = LocalDate.now(ZONE);
        if (value == null || value.isBlank()) {
            return now;
        }
        try {
            return LocalDate.parse(value.trim());
        } catch (Exception ex) {
            return now;
        }
    }

    private List<CinemaShowtimeGroupDto> filterByKeyword(List<CinemaShowtimeGroupDto> groups, String keyword) {
        if (groups == null || groups.isEmpty() || keyword == null || keyword.isBlank()) {
            return groups == null ? List.of() : groups;
        }
        String kw = keyword.trim().toLowerCase(Locale.ROOT);
        List<CinemaShowtimeGroupDto> result = new ArrayList<>();
        for (CinemaShowtimeGroupDto group : groups) {
            boolean cinemaMatched = contains(group.getCinemaName(), kw)
                    || contains(group.getCinemaAddress(), kw);
            List<ShowtimeDto> showtimes = group.getShowtimes() == null ? List.of() : group.getShowtimes();
            List<ShowtimeDto> matchedShowtimes = cinemaMatched
                    ? showtimes
                    : showtimes.stream()
                    .filter(s -> contains(s.getMovieTitle(), kw)
                            || contains(s.getGenre(), kw)
                            || contains(s.getRoomName(), kw))
                    .toList();
            if (!matchedShowtimes.isEmpty()) {
                CinemaShowtimeGroupDto copy = new CinemaShowtimeGroupDto();
                copy.setCinemaId(group.getCinemaId());
                copy.setCinemaName(group.getCinemaName());
                copy.setCinemaAddress(group.getCinemaAddress());
                copy.setShowtimes(matchedShowtimes);
                result.add(copy);
            }
        }
        return result;
    }

    private boolean contains(String text, String keyword) {
        return text != null && text.toLowerCase(Locale.ROOT).contains(keyword);
    }
}
