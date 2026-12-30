import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse } from "axios";
import * as crypto from "crypto";
import pkg from "./package.json";
import {
  ApplePayDomainApi,
  BizumApi,
  CheckoutSessionsApi,
  CustomersApi,
  PaymentMethodsApi,
  PaymentsApi,
  POSAuthTokenApi,
  PricesApi,
  ProductsApi,
  SubscriptionsApi,
  TaxRatesApi,
  WebhooksApi,
  ApplePayCertificateApi,
} from "./src";
import { BASE_PATH } from "./src/base";
import { Configuration } from "./src/configuration";

export * from "./src";
export {
  Connect,
  ConnectException,
  type ConnectClient,
  type ConnectMode,
  type ConnectResult,
} from "./connect";

const DEFAULT_USER_AGENT = `MONEI/Node/${pkg.version} (NodeJS ${process.version})`;

/**
 * Response structure for API exceptions returned by the MONEI API
 */
export type ApiExceptionResponse = {
  status: string;
  statusCode: number;
  requestId: string;
  message: string;
  requestTime: string;
};

/**
 * Exception class for handling MONEI API errors
 * Contains detailed information about the error including status, statusCode,
 * requestId, and requestTime for debugging and logging purposes
 */
export class ApiException extends Error {
  status: string;
  statusCode: number;
  requestId: string;
  requestTime: Date;

  /**
   * Creates a new ApiException instance
   * @param res - The API exception response from the MONEI API
   */
  constructor(res: ApiExceptionResponse) {
    super(res.message);
    this.status = res.status;
    this.statusCode = res.statusCode;
    this.requestId = res.requestId;
    this.requestTime = new Date(res.requestTime);
  }
}

/**
 * Extracts and returns the data from an Axios response
 * @param res - The Axios response object
 * @returns The data contained in the response
 */
const responseHandler = (res: AxiosResponse) => res.data;

/**
 * Handles errors from API requests
 * Transforms API errors into ApiException instances or rethrows other errors
 * @param error - The error object from a failed request
 * @throws {ApiException} When the error contains response data from the API
 * @throws {Error} When the error is of another type
 */
const errorHandler = (error: any) => {
  if (error?.response?.data) {
    throw new ApiException(error.response.data);
  }
  throw error instanceof Error ? error : new Error("Something went wrong");
};

/**
 * Main MONEI SDK client class
 * Provides access to MONEI's payment processing APIs including payments,
 * payment methods, subscriptions, and Apple Pay domain verification
 */
export class Monei {
  private apiKey: string;
  private accountId?: string;
  private userAgent: string;
  /** Axios HTTP client instance used for API requests */
  client!: AxiosInstance;
  /** API for managing payments */
  payments!: PaymentsApi;
  /** API for managing payment methods */
  paymentMethods!: PaymentMethodsApi;
  /** API for managing subscriptions */
  subscriptions!: SubscriptionsApi;
  /** API for managing customers and their saved payment methods */
  customers!: CustomersApi;
  /** API for managing products */
  products!: ProductsApi;
  /** API for managing product prices */
  prices!: PricesApi;
  /** API for managing tax rates */
  taxRates!: TaxRatesApi;
  /** API for managing checkout sessions */
  checkoutSessions!: CheckoutSessionsApi;
  /** API for managing webhooks */
  webhooks!: WebhooksApi;
  /** API for Apple Pay domain verification */
  applePayDomain!: ApplePayDomainApi;
  /** API for managing Apple Pay certificates */
  applePayCertificate!: ApplePayCertificateApi;
  /** API for managing Bizum */
  bizum!: BizumApi;
  /** API for creating POS auth tokens */
  posAuthToken!: POSAuthTokenApi;

  /**
   * Creates a new MONEI SDK client instance
   * @param apiKey - Your MONEI API key
   * @param options - Additional configuration options including accountId for acting on behalf of merchants,
   *                  userAgent for identifying your application, and any Axios request configuration
   */
  constructor(
    apiKey: string,
    options?: AxiosRequestConfig & { accountId?: string; userAgent?: string },
  ) {
    const { accountId, userAgent, ...baseOptions } = options || {};

    this.apiKey = apiKey;
    this.accountId = accountId;
    this.userAgent = userAgent || DEFAULT_USER_AGENT;

    // Initialize the client
    this.client = axios.create(baseOptions);

    // Add response interceptor
    this.client.interceptors.response.use(responseHandler, errorHandler);

    // Add request interceptor for user agent validation
    this.client.interceptors.request.use((config) => {
      // If accountId is being used, validate that a custom userAgent is set
      if (this.accountId && this.userAgent === DEFAULT_USER_AGENT) {
        throw new Error("User-Agent must be provided when using Account ID");
      }
      return config;
    });

    // Set headers
    this.client.defaults.headers.common["User-Agent"] = this.userAgent;
    if (this.accountId) {
      this.client.defaults.headers.common["MONEI-Account-ID"] = this.accountId;
    }

    // Initialize API instances with the same client and config
    const config = new Configuration({ apiKey: this.apiKey, baseOptions: {} });
    this.payments = new PaymentsApi(config, BASE_PATH, this.client);
    this.paymentMethods = new PaymentMethodsApi(config, BASE_PATH, this.client);
    this.subscriptions = new SubscriptionsApi(config, BASE_PATH, this.client);
    this.customers = new CustomersApi(config, BASE_PATH, this.client);
    this.products = new ProductsApi(config, BASE_PATH, this.client);
    this.prices = new PricesApi(config, BASE_PATH, this.client);
    this.taxRates = new TaxRatesApi(config, BASE_PATH, this.client);
    this.checkoutSessions = new CheckoutSessionsApi(config, BASE_PATH, this.client);
    this.webhooks = new WebhooksApi(config, BASE_PATH, this.client);
    this.applePayDomain = new ApplePayDomainApi(config, BASE_PATH, this.client);
    this.applePayCertificate = new ApplePayCertificateApi(config, BASE_PATH, this.client);
    this.bizum = new BizumApi(config, BASE_PATH, this.client);
    this.posAuthToken = new POSAuthTokenApi(config, BASE_PATH, this.client);
  }

  /**
   * Set the account ID to act on behalf of a merchant
   * @param accountId - The merchant's account ID
   * @throws {Error} When trying to set an account ID with the default User-Agent
   */
  setAccountId(accountId: string | undefined) {
    // If setting accountId and using default User-Agent
    if (accountId && this.userAgent === DEFAULT_USER_AGENT) {
      throw new Error("User-Agent must be set before using Account ID");
    }

    this.accountId = accountId;

    // Update headers in client
    if (accountId) {
      this.client.defaults.headers.common["MONEI-Account-ID"] = accountId;
    } else {
      delete this.client.defaults.headers.common["MONEI-Account-ID"];
    }
  }

  /**
   * Set a custom User-Agent header
   * @param userAgent - Custom User-Agent string to identify your application
   */
  setUserAgent(userAgent: string) {
    this.userAgent = userAgent;

    // Update headers in client
    this.client.defaults.headers.common["User-Agent"] = userAgent;
  }

  /**
   * Verify the `MONEI-Signature` header and return the parsed request body.
   *
   * Without a secret, `v1` must match the API key. With a secret (`whsec_` or
   * `mksec_`), one `v2` must match the secret. `v1` is not used then.
   *
   * The body is returned parsed as-is (not transformed). Its shape depends on
   * the source, so no type is assumed: a payment `callbackUrl` sends the Payment
   * object, while account webhooks send an event envelope `{ id, type, object,
   * ... }` whose `object` varies by event (payment, subscription, etc.). Pass
   * the expected type, e.g. `verifySignature<Payment>(body, signature)` for a
   * payment callback.
   *
   * @param body - Raw request body as a string
   * @param signature - Value of the `MONEI-Signature` header
   * @param secret - Signing secret for `v2`
   * @returns The verified, parsed body (typed as `T`; `unknown` by default)
   * @throws {ApiException} When the signature is missing, malformed, or invalid
   */
  verifySignature<T = unknown>(body: string, signature: string, secret?: string): T {
    const failure = () =>
      new ApiException({
        status: "ERROR",
        statusCode: 401,
        requestId: "",
        message: "Signature verification failed",
        requestTime: new Date().toISOString(),
      });

    // An empty key gives an HMAC that anyone can make, for example from an empty variable.
    if (secret !== undefined && (typeof secret !== "string" || secret === "")) {
      throw failure();
    }
    if (typeof signature !== "string") {
      throw failure();
    }

    let t: string | undefined;
    let v1: string | undefined;
    const v2: string[] = [];
    for (const element of signature.split(",")) {
      const separator = element.indexOf("=");
      if (separator === -1) {
        throw failure();
      }
      const key = element.slice(0, separator);
      const value = element.slice(separator + 1);
      if (key === "t") t = value;
      else if (key === "v1") v1 = value;
      else if (key === "v2") v2.push(value);
    }
    if (!t) {
      throw failure();
    }

    const expected = Buffer.from(
      crypto
        .createHmac("SHA256", secret ?? this.apiKey)
        .update(`${t}.${body}`)
        .digest("hex"),
    );
    const candidates = secret === undefined ? (v1 === undefined ? [] : [v1]) : v2;
    // Compare byte lengths, not string lengths: timingSafeEqual throws a RangeError on a mismatch.
    const valid = candidates.some((candidate) => {
      const actual = Buffer.from(candidate);
      return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
    });

    if (!valid) {
      throw failure();
    }

    return JSON.parse(body) as T;
  }
}
