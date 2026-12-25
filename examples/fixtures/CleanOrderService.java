package com.example.order;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestTemplate;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

@Service
public class CleanOrderService {
    private static final Logger log = LoggerFactory.getLogger(CleanOrderService.class);

    private final ThreadPoolExecutor worker = new ThreadPoolExecutor(
        4, 8, 60L, TimeUnit.SECONDS,
        new ArrayBlockingQueue<>(256),
        new ThreadPoolExecutor.CallerRunsPolicy()
    );
    private final RestTemplate restTemplate;

    public CleanOrderService() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(1500);
        factory.setReadTimeout(2500);
        this.restTemplate = new RestTemplate(factory);
    }

    @Transactional(rollbackFor = Exception.class)
    public void createOrder(String orderId) {
        log.info("creating order {}", orderId);
        try {
            restTemplate.getForObject("http://inventory/api/" + orderId, String.class);
        } catch (RuntimeException ex) {
            log.warn("inventory call failed for {}", orderId, ex);
            throw ex;
        }
    }
}
