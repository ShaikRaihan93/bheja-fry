package com.bhejafry

import org.springframework.boot.SpringApplication
import org.springframework.boot.autoconfigure.SpringBootApplication
import org.springframework.boot.context.properties.ConfigurationPropertiesScan

@SpringBootApplication
@ConfigurationPropertiesScan
class BhejaFryApplication {
    static void main(String[] args) {
        SpringApplication.run(BhejaFryApplication, args)
    }
}
