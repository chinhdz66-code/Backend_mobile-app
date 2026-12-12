package vn.cqs.admin.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import lombok.Getter;
import lombok.Setter;

import java.util.List;
import java.util.Map;

/**
 * Kết quả phân trang từ GET /api/bookings/all.
 * Backend trả duLieu = { total, page, limit, total_pages, bookings: [...] }.
 * Mỗi booking là Map vì danh sách dùng chung resolver duLieu kiểu Object.
 */
@Getter
@Setter
@JsonIgnoreProperties(ignoreUnknown = true)
public class BookingListResult {

    private Long total;
    private Integer page;
    private Integer limit;
    private Long totalPages;
    private List<Map<String, Object>> bookings;
}
