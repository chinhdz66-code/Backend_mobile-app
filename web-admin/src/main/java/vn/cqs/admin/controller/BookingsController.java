package vn.cqs.admin.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import vn.cqs.admin.dto.BookingDetailDto;
import vn.cqs.admin.security.CurrentUser;
import vn.cqs.admin.service.BackendApiClient;

@Controller
@RequiredArgsConstructor
public class BookingsController {

    private final BackendApiClient apiClient;

    @GetMapping("/bookings")
    public String page(@RequestParam(value = "id", required = false) Long bookingId, Model model) {
        model.addAttribute("bookingId", bookingId);
        if (bookingId == null) {
            return "bookings";
        }

        String token = CurrentUser.token();
        if (token == null) {
            model.addAttribute("error", "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.");
            return "bookings";
        }

        try {
            BookingDetailDto booking = apiClient.getBooking(bookingId, token);
            if (booking == null) {
                model.addAttribute("error", "Không tìm thấy đơn đặt vé #" + bookingId);
            } else {
                model.addAttribute("booking", booking);
            }
        } catch (Exception ex) {
            model.addAttribute("error", "Không tìm thấy đơn đặt vé #" + bookingId + ": " + ex.getMessage());
        }
        return "bookings";
    }
}
