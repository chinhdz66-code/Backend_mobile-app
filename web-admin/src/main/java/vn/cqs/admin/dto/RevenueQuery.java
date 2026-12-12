package vn.cqs.admin.dto;

public record RevenueQuery(
        String mode,
        String date,
        String month,
        String year,
        Integer monthNum,
        Integer day
) {
}
