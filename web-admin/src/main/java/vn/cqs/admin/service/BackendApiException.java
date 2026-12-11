package vn.cqs.admin.service;

import lombok.Getter;

@Getter
public class BackendApiException extends RuntimeException {

    private final int status;

    public BackendApiException(int status, String message) {
        super(message);
        this.status = status;
    }
}
