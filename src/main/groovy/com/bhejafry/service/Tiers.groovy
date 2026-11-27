package com.bhejafry.service

final class Tiers {
    private Tiers() {}

    static String of(int score) {
        if (score >= 800) return 'Bheja Master'
        if (score >= 600) return 'Masaledar'
        if (score >= 400) return 'Crispy'
        if (score >= 200) return 'Tadka'
        'Kaccha'
    }
}
