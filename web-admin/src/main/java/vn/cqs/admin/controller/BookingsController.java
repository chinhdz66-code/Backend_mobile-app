package vn.cqs.admin.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;
import vn.cqs.admin.dto.BookingDetailDto;
import vn.cqs.admin.dto.BookingListResult;
import vn.cqs.admin.dto.UserDto;
import vn.cqs.admin.security.CurrentUser;
import vn.cqs.admin.service.BackendApiClient;

import java.util.Map;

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

        BookingDetailDto booking = null;
        // Nếu người dùng nhập ID cụ thể -> tìm theo ID
        if (bookingId != null) {
            try {
                booking = apiClient.getBooking(bookingId, token);
                if (booking == null) {
                    model.addAttribute("error", "Không tìm thấy đơn đặt vé #" + bookingId);
                }
            } catch (Exception ex) {
                model.addAttribute("error", "Không tìm thấy đơn đặt vé #" + bookingId + ": " + ex.getMessage());
            }
        }

        // Luôn tải danh sách đơn để hiển thị trên bảng
        BookingListResult listResult = null;
        try {
            listResult = apiClient.listBookings(token, status, pageNum, 15);
            if (listResult != null) {
                model.addAttribute("bookings", listResult.getBookings());
                model.addAttribute("totalBookings", listResult.getTotal());
                model.addAttribute("totalPages", listResult.getTotalPages());
            }
        } catch (Exception ex) {
            model.addAttribute("listError", "Không thể tải danh sách đơn: " + ex.getMessage());
        }

        if (booking != null) {
            enrichBookingCustomerInfo(booking, listResult, token);
            model.addAttribute("booking", booking);
        }

        return "bookings";
    }

    private void enrichBookingCustomerInfo(BookingDetailDto booking, BookingListResult listResult, String token) {
        if (listResult != null && listResult.getBookings() != null && booking.getBookingId() != null) {
            for (Map<String, Object> row : listResult.getBookings()) {
                Object rowId = row.get("booking_id");
                if (rowId != null && booking.getBookingId().toString().equals(rowId.toString())) {
                    if (isBlank(booking.getFullName()) && row.get("full_name") != null) {
                        booking.setFullName(String.valueOf(row.get("full_name")));
                    }
                    if (isBlank(booking.getEmail()) && row.get("email") != null) {
                        booking.setEmail(String.valueOf(row.get("email")));
                    }
                    if ((booking.getPaidAt() == null || booking.getPaidAt().isBlank()) && row.get("paid_at") != null) {
                        booking.setPaidAt(String.valueOf(row.get("paid_at")).trim());
                    }
                    break;
                }
            }
        }

        if ((isBlank(booking.getFullName()) || isBlank(booking.getEmail())) && booking.getUserId() != null) {
            try {
                for (UserDto user : apiClient.listUsers(token)) {
                    if (booking.getUserId().equals(user.getUserId())) {
                        if (isBlank(booking.getFullName())) {
                            booking.setFullName(user.getFullName());
                        }
                        if (isBlank(booking.getEmail())) {
                            booking.setEmail(user.getEmail());
                        }
                        break;
                    }
                }
            } catch (Exception ignored) {
                // Nếu không tải được danh sách user thì giữ nguyên giá trị hiện có
            }
        }
    }

    private boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    @PostMapping("/bookings/{id}/cancel")
    public String cancelBooking(
            @PathVariable("id") long id,
            RedirectAttributes redirectAttributes
    ) {
        String token = CurrentUser.token();
        if (token == null) {
            redirectAttributes.addFlashAttribute("error", "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.");
            return "redirect:/bookings";
        }
        try {
            apiClient.cancelBookingAdmin(id, token);
            redirectAttributes.addFlashAttribute("success", "Đã hủy đơn đặt vé #" + id);
        } catch (Exception ex) {
            redirectAttributes.addFlashAttribute("error", "Hủy đơn thất bại: " + ex.getMessage());
        }
        return "redirect:/bookings";
    }
}
