package vn.cqs.admin.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@JsonIgnoreProperties(ignoreUnknown = true)
public class ApiEnvelope<T> {

    private String trangThai;
    private String thongBao;
    private Integer soLuong;
    private T duLieu;
    private String token;
    private String chiTiet;
}
