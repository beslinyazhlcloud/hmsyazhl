package com.careflow.hms;

import java.util.UUID;
import jakarta.validation.Valid;
import com.careflow.hms.identity.AccountPrincipal;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/patients")
class FullPatientRegistrationController {
    private final FullPatientRegistrationService service;
    FullPatientRegistrationController(FullPatientRegistrationService service) { this.service=service; }
    @PostMapping("/full") @ResponseStatus(HttpStatus.CREATED)
    UUID create(@Valid @RequestBody FullPatientRegistration input,@AuthenticationPrincipal AccountPrincipal actor,jakarta.servlet.http.HttpServletRequest request) { requireSession(request); return service.create(input,actor.id()); }
    @GetMapping("/{id}/full")
    FullPatientRegistrationService.FullPatient read(@PathVariable UUID id,@AuthenticationPrincipal AccountPrincipal actor,jakarta.servlet.http.HttpServletRequest request) { requireSession(request); return service.read(id,actor.id()); }
    private void requireSession(jakarta.servlet.http.HttpServletRequest request) {
        var session=request.getSession(false);
        if(session==null || session.getAttribute("SPRING_SECURITY_CONTEXT")==null || request.getHeader("Authorization")!=null) throw new org.springframework.web.server.ResponseStatusException(HttpStatus.UNAUTHORIZED);
    }
    @ExceptionHandler(org.springframework.web.bind.MethodArgumentNotValidException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    void invalidInput() { /* Do not log rejected patient values. */ }
    @ExceptionHandler(org.springframework.http.converter.HttpMessageNotReadableException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    void invalidJson() { /* Do not log malformed patient input. */ }
    @ExceptionHandler(org.springframework.dao.DataAccessException.class)
    @ResponseStatus(HttpStatus.INTERNAL_SERVER_ERROR)
    void databaseFailure() { /* Database exception details can contain patient values. */ }
}
