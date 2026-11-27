package com.bhejafry.service

import com.bhejafry.domain.JournalEntry
import com.bhejafry.domain.JournalEntryRepository
import com.bhejafry.web.ApiException
import groovy.json.JsonOutput
import groovy.json.JsonSlurper
import org.springframework.data.domain.PageRequest
import org.springframework.stereotype.Service

@Service
class JournalService {
    static final int MAX_JSON = 20_000

    private final JournalEntryRepository repo

    JournalService(JournalEntryRepository repo) { this.repo = repo }

    Map add(Long userId, String kind, Object data, String clientId = null) {
        if (!(kind ==~ /[a-z0-9-]{1,40}/)) throw ApiException.badRequest('Invalid kind.')
        if (clientId != null && !(clientId ==~ /[A-Za-z0-9-]{1,64}/)) throw ApiException.badRequest('Invalid clientId.')
        if (clientId) {
            def existing = repo.findByUserIdAndClientId(userId, clientId)
            if (existing.present) return view(existing.get())
        }
        if (!(data instanceof Map)) throw ApiException.badRequest('data must be an object.')
        String json = JsonOutput.toJson(data)
        if (json.length() > MAX_JSON) throw ApiException.badRequest('Entry is too long.')
        view(repo.save(new JournalEntry(userId: userId, kind: kind, dataJson: json, clientId: clientId ?: null)))
    }

    List<Map> list(Long userId, String kind) {
        repo.findByUserIdAndKindOrderByCreatedAtDesc(userId, kind, PageRequest.of(0, 100)).collect { view(it) }
    }

    void delete(Long userId, Long id) {
        JournalEntry e = repo.findByIdAndUserId(id, userId).orElseThrow { ApiException.notFound('Entry not found.') }
        repo.delete(e)
    }

    private static Map view(JournalEntry e) {
        [id: e.id, kind: e.kind, data: new JsonSlurper().parseText(e.dataJson), createdAt: e.createdAt.toString()]
    }
}
