package com.shop.clothingstore.requestModel;

import jakarta.validation.constraints.PositiveOrZero;

public record QuantityRequest(
        @PositiveOrZero int quantity) {
}
