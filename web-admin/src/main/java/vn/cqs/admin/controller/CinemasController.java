package vn.cqs.admin.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import vn.cqs.admin.dto.CinemaDto;
import vn.cqs.admin.dto.CinemaShowtimeGroupDto;
import vn.cqs.admin.dto.ShowtimeDto;
import vn.cqs.admin.service.BackendApiClient;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Controller
@RequiredArgsConstructor
public class CinemasController {

    private final BackendApiClient apiClient;

    @GetMapping("/cinemas")
    public String list(Model model) {
        List<CinemaDto> cinemas;
        try {
            cinemas = apiClient.listCinemas();
        } catch (Exception ex) {
            cinemas = List.of();
            model.addAttribute("error", "Không tải được danh sách rạp: " + ex.getMessage());
        }
        model.addAttribute("cinemas", cinemas);
        model.addAttribute("totalCinemas", cinemas.size());
        return "cinemas";
    }

    @GetMapping("/cinemas/{cinemaId}")
    public String detail(@PathVariable Long cinemaId, Model model) {
        CinemaDto cinema = null;
        List<CinemaShowtimeGroupDto> groups = List.of();
        try {
            cinema = apiClient.getCinema(cinemaId);
            groups = apiClient.listShowtimes(null, cinemaId, null);
        } catch (Exception ex) {
            model.addAttribute("error", "Không tải được thông tin rạp: " + ex.getMessage());
        }

        List<ShowtimeDto> showtimes = new ArrayList<>();
        for (CinemaShowtimeGroupDto group : groups) {
            if (group.getShowtimes() != null) {
                showtimes.addAll(group.getShowtimes());
            }
        }
        showtimes.sort(Comparator.comparing(ShowtimeDto::getStartTime,
                Comparator.nullsLast(Comparator.naturalOrder())));

        Map<Long, Map<String, Object>> roomMap = new LinkedHashMap<>();
        for (ShowtimeDto showtime : showtimes) {
            if (showtime.getRoomId() == null) {
                continue;
            }
            Map<String, Object> room = roomMap.computeIfAbsent(showtime.getRoomId(), id -> {
                Map<String, Object> row = new LinkedHashMap<>();
                row.put("roomId", id);
                row.put("roomName", showtime.getRoomName());
                row.put("capacity", showtime.getCapacity());
                row.put("showtimeCount", 0);
                return row;
            });
            room.put("showtimeCount", (Integer) room.get("showtimeCount") + 1);
        }

        int limit = Math.min(showtimes.size(), 60);
        model.addAttribute("cinema", cinema);
        model.addAttribute("cinemaId", cinemaId);
        model.addAttribute("rooms", new ArrayList<>(roomMap.values()));
        model.addAttribute("showtimes", showtimes.subList(0, limit));
        model.addAttribute("shownShowtimes", limit);
        model.addAttribute("totalRooms", roomMap.size());
        model.addAttribute("totalShowtimes", showtimes.size());
        return "cinema-detail";
    }
}
