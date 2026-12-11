package com.example.student_management_api.subject;

import com.example.student_management_api.auth.ActorResolver;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/subjects")
public class SubjectController {
    private final SubjectService service;
    private final ActorResolver actors;
    public SubjectController(SubjectService service, ActorResolver actors) {
        this.service = service;
        this.actors = actors;
    }
    @GetMapping
    public List<SubjectResponse> list(@RequestParam(required = false) String search,
        @RequestParam(required = false) Long departmentId, @RequestParam(required = false) String status) {
        return service.list(search, departmentId, status);
    }
    @GetMapping("/{id}") public SubjectResponse get(@PathVariable Long id) { return service.get(id); }
    @PostMapping @ResponseStatus(HttpStatus.CREATED)
    public SubjectResponse create(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody SubjectRequest request) {
        return service.create(actors.from(jwt), request);
    }
    @PutMapping("/{id}")
    public SubjectResponse update(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id, @Valid @RequestBody SubjectRequest request) {
        return service.update(actors.from(jwt), id, request);
    }
    @DeleteMapping("/{id}") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id) { service.delete(actors.from(jwt), id); }
}
