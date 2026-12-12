package vn.cqs.admin.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import vn.cqs.admin.dto.BookingDetailDto;
import vn.cqs.admin.dto.BookingListResult;
import vn.cqs.admin.security.CurrentUser;
import vn.cqs.admin.service.BackendApiClient;

@Controller
@RequiredArgsConstructor
public class BookingsController {

    private final BackendApiClient apiClient;

    @GetMapping("/bookings")
    public String page(
            @RequestParam(value = "id", required = false) Long bookingId,
            @RequestParam(value = "status", required = false) String status,
            @RequestParam(value = "page", defaultValue = "1") Integer pageNum,
            Model model
    ) {
        model.addAttribute("bookingId", bookingId);
        model.addAttribute("currentStatus", status);
        model.addAttribute("currentPage", pageNum);

        String token = CurrentUser.token();
        if (token == null) {
            model.addAttribute("error", "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.");
            return "bookings";
        }

        // Nếu người dùng nhập ID cụ thể -> tìm theo ID
        if (bookingId != null) {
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
        }

        // Luôn tải danh sách đơn để hiển thị trên bảng
        try {
            BookingListResult listResult = apiClient.listBookings(token, status, pageNum, 15);
            if (listResult != null) {
                model.addAttribute("bookings", listResult.getBookings());
                model.addAttribute("totalBookings", listResult.getTotal());
                model.addAttribute("totalPages", listResult.getTotalPages());
            }
        } catch (Exception ex) {
            model.addAttribute("listError", "Không thể tải danh sách đơn: " + ex.getMessage());
        }

        return "bookings";
    }
}
