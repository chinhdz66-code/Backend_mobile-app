package vn.cqs.admin.dto;

public record OccupancyQuery(
        String mode,
        String date,
        String month,
        String year,
        Long cinemaId
) {
}
