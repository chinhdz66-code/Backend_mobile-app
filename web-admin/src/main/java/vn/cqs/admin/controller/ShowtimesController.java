package vn.cqs.admin.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseBody;
import vn.cqs.admin.dto.CinemaDto;
import vn.cqs.admin.dto.CinemaShowtimeGroupDto;
import vn.cqs.admin.dto.SeatMapDto;
import vn.cqs.admin.dto.ShowtimeDto;
import vn.cqs.admin.service.BackendApiClient;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.HashSet;
import java.util.List;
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
            groups = apiClient.listShowtimes(dateParam, cinemaId, keyword);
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
}
