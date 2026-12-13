package com.ex.orders.api;

import jakarta.ws.rs.*;

@Path("/v1/invoices")
public class InvoicesResource {
    private final SecurityContext context;

    public InvoicesResource(SecurityContext context) { this.context = context; }

    @GET
    @Path("{invoiceId}")
    public String retrieveOne(@PathParam("invoiceId") final Long invoiceId) {
        context.authenticatedUser().validateHasReadPermission(OrderApiConstants.RESOURCE);
        return "{}";
    }

    @DELETE
    @Path("{invoiceId}")
    public String delete(@PathParam("invoiceId") final Long invoiceId) { return "{}"; }
}
