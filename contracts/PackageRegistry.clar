(define-constant ERR-INVALID-PACKAGE u1001)
(define-constant ERR-ALREADY-EXISTS u1002)
(define-constant ERR-UNAUTHORIZED u1003)
(define-constant ERR-INVALID-STATUS u1004)
(define-constant ERR-INVALID-METADATA u1005)
(define-constant ERR-PACKAGE-INACTIVE u1006)
(define-constant ERR-INVALID-ID u1007)
(define-constant ERR-MAX-PACKAGES-EXCEEDED u1008)
(define-constant ERR-INVALID-OWNER u1009)
(define-constant ERR-INVALID-TIMESTAMP u1010)
(define-constant ERR-INVALID-UPDATE u1011)
(define-constant ERR-NO-PACKAGE u1012)
(define-constant ERR-UPDATE-NOT-ALLOWED u1013)
(define-constant ERR-INVALID-PARAM u1014)
(define-constant ERR-AUTHORITY-NOT-SET u1015)
(define-constant ERR-INVALID-AUTHORITY u1016)
(define-constant ERR-INVALID-CREATION-FEE u1017)
(define-constant ERR-INVALID-MAX-PACKAGES u1018)
(define-constant ERR-INVALID-INITIAL-STATUS u1019)
(define-constant ERR-INVALID-METADATA-URI u1020)
(define-constant ERR-INVALID-LOCATION u1021)
(define-constant ERR-INVALID-CURRENCY u1022)
(define-constant ERR-INVALID-WEIGHT u1023)
(define-constant ERR-INVALID-DIMENSIONS u1024)
(define-constant ERR-INVALID-INSURANCE u1025)
(define-constant ERR-INVALID-RECIPIENT u1026)
(define-constant ERR-INVALID-SENDER u1027)
(define-constant ERR-INVALID-TRACKING-CODE u1028)
(define-constant ERR-INVALID-ORIGIN u1029)
(define-constant ERR-INVALID-DESTINATION u1030)

(define-data-var next-id uint u0)
(define-data-var max-packages uint u1000000)
(define-data-var creation-fee uint u100)
(define-data-var authority-contract (optional principal) none)
(define-data-var contract-owner principal tx-sender)

(define-map packages
  {package-id: (string-ascii 32)}
  {
    owner: principal,
    created-at: uint,
    initial-status: (string-ascii 20),
    metadata-uri: (string-utf8 256),
    is-active: bool,
    location: (string-utf8 100),
    currency: (string-ascii 10),
    weight: uint,
    dimensions: (string-ascii 20),
    insurance-value: uint,
    recipient: principal,
    sender: principal,
    tracking-code: (string-ascii 50),
    origin: (string-utf8 100),
    destination: (string-utf8 100)
  }
)

(define-map package-updates
  {package-id: (string-ascii 32)}
  {
    update-status: (string-ascii 20),
    update-timestamp: uint,
    updater: principal,
    update-location: (string-utf8 100)
  }
)

(define-map package-history
  {package-id: (string-ascii 32), index: uint}
  {
    status: (string-ascii 20),
    timestamp: uint,
    location: (string-utf8 100)
  }
)

(define-map history-index
  {package-id: (string-ascii 32)}
  uint
)

(define-private (validate-id (id (string-ascii 32)))
  (if (and (> (len id) u0) (<= (len id) u32))
    (ok true)
    (err ERR-INVALID-ID))
)

(define-private (validate-status (status (string-ascii 20)))
  (if (or (is-eq status "pending") (is-eq status "shipped") (is-eq status "delivered") (is-eq status "returned"))
    (ok true)
    (err ERR-INVALID-STATUS))
)

(define-private (validate-metadata-uri (uri (string-utf8 256)))
  (if (and (> (len uri) u0) (<= (len uri) u256))
    (ok true)
    (err ERR-INVALID-METADATA-URI))
)

(define-private (validate-location (loc (string-utf8 100)))
  (if (and (> (len loc) u0) (<= (len loc) u100))
    (ok true)
    (err ERR-INVALID-LOCATION))
)

(define-private (validate-currency (cur (string-ascii 10)))
  (if (or (is-eq cur "STX") (is-eq cur "USD") (is-eq cur "BTC"))
    (ok true)
    (err ERR-INVALID-CURRENCY))
)

(define-private (validate-weight (w uint))
  (if (> w u0)
    (ok true)
    (err ERR-INVALID-WEIGHT))
)

(define-private (validate-dimensions (dim (string-ascii 20)))
  (if (> (len dim) u0)
    (ok true)
    (err ERR-INVALID-DIMENSIONS))
)

(define-private (validate-insurance (ins uint))
  (if (>= ins u0)
    (ok true)
    (err ERR-INVALID-INSURANCE))
)

(define-private (validate-principal (p principal))
  (if (not (is-eq p tx-sender))
    (ok true)
    (err ERR-INVALID-PARAM))
)

(define-private (validate-tracking-code (code (string-ascii 50)))
  (if (and (> (len code) u0) (<= (len code) u50))
    (ok true)
    (err ERR-INVALID-TRACKING-CODE))
)

(define-private (validate-origin-destination (loc (string-utf8 100)))
  (if (and (> (len loc) u0) (<= (len loc) u100))
    (ok true)
    (err ERR-INVALID-ORIGIN))
)

(define-public (set-authority-contract (contract-principal principal))
  (begin
    (asserts! (is-eq tx-sender (var-get contract-owner)) (err ERR-UNAUTHORIZED))
    (asserts! (is-none (var-get authority-contract)) (err ERR-AUTHORITY-NOT-SET))
    (var-set authority-contract (some contract-principal))
    (ok true)
  )
)

(define-public (set-max-packages (new-max uint))
  (begin
    (asserts! (is-eq tx-sender (var-get contract-owner)) (err ERR-UNAUTHORIZED))
    (asserts! (> new-max u0) (err ERR-INVALID-MAX-PACKAGES))
    (var-set max-packages new-max)
    (ok true)
  )
)

(define-public (set-creation-fee (new-fee uint))
  (begin
    (asserts! (is-eq tx-sender (var-get contract-owner)) (err ERR-UNAUTHORIZED))
    (asserts! (>= new-fee u0) (err ERR-INVALID-CREATION-FEE))
    (var-set creation-fee new-fee)
    (ok true)
  )
)

(define-public (register-package 
  (package-id (string-ascii 32))
  (initial-status (string-ascii 20))
  (metadata-uri (string-utf8 256))
  (location (string-utf8 100))
  (currency (string-ascii 10))
  (weight uint)
  (dimensions (string-ascii 20))
  (insurance-value uint)
  (recipient principal)
  (sender principal)
  (tracking-code (string-ascii 50))
  (origin (string-utf8 100))
  (destination (string-utf8 100))
)
  (let (
    (next (var-get next-id))
    (current-max (var-get max-packages))
    (authority (var-get authority-contract))
  )
    (asserts! (< next current-max) (err ERR-MAX-PACKAGES-EXCEEDED))
    (try! (validate-id package-id))
    (try! (validate-status initial-status))
    (try! (validate-metadata-uri metadata-uri))
    (try! (validate-location location))
    (try! (validate-currency currency))
    (try! (validate-weight weight))
    (try! (validate-dimensions dimensions))
    (try! (validate-insurance insurance-value))
    (try! (validate-principal recipient))
    (try! (validate-principal sender))
    (try! (validate-tracking-code tracking-code))
    (try! (validate-origin-destination origin))
    (try! (validate-origin-destination destination))
    (asserts! (not (map-get? packages {package-id: package-id})) (err ERR-ALREADY-EXISTS))
    (let ((authority-recipient (unwrap! authority (err ERR-AUTHORITY-NOT-SET))))
      (try! (stx-transfer? (var-get creation-fee) tx-sender authority-recipient))
    )
    (map-set packages {package-id: package-id}
      {
        owner: tx-sender,
        created-at: block-height,
        initial-status: initial-status,
        metadata-uri: metadata-uri,
        is-active: true,
        location: location,
        currency: currency,
        weight: weight,
        dimensions: dimensions,
        insurance-value: insurance-value,
        recipient: recipient,
        sender: sender,
        tracking-code: tracking-code,
        origin: origin,
        destination: destination
      }
    )
    (map-set history-index {package-id: package-id} u0)
    (map-set package-history {package-id: package-id, index: u0}
      {
        status: initial-status,
        timestamp: block-height,
        location: location
      }
    )
    (map-set history-index {package-id: package-id} u1)
    (var-set next-id (+ next u1))
    (print { event: "package-registered", package-id: package-id, owner: tx-sender })
    (ok package-id)
  )
)

(define-public (update-package-status
  (package-id (string-ascii 32))
  (new-status (string-ascii 20))
  (new-location (string-utf8 100))
)
  (let ((pkg (map-get? packages {package-id: package-id})))
    (match pkg
      p
      (begin
        (asserts! (is-eq (get owner p) tx-sender) (err ERR-UNAUTHORIZED))
        (asserts! (get is-active p) (err ERR-PACKAGE-INACTIVE))
        (try! (validate-status new-status))
        (try! (validate-location new-location))
        (let ((current-index (unwrap! (map-get? history-index {package-id: package-id}) (err ERR-NO-PACKAGE))))
          (map-set package-history {package-id: package-id, index: current-index}
            {
              status: new-status,
              timestamp: block-height,
              location: new-location
            }
          )
          (map-set history-index {package-id: package-id} (+ current-index u1))
        )
        (map-set package-updates {package-id: package-id}
          {
            update-status: new-status,
            update-timestamp: block-height,
            updater: tx-sender,
            update-location: new-location
          }
        )
        (print { event: "package-updated", package-id: package-id })
        (ok true)
      )
      (err ERR-NO-PACKAGE)
    )
  )
)

(define-public (transfer-ownership 
  (package-id (string-ascii 32))
  (new-owner principal)
)
  (let ((pkg (map-get? packages {package-id: package-id})))
    (match pkg
      p
      (begin
        (asserts! (is-eq (get owner p) tx-sender) (err ERR-UNAUTHORIZED))
        (asserts! (get is-active p) (err ERR-PACKAGE-INACTIVE))
        (try! (validate-principal new-owner))
        (map-set packages {package-id: package-id}
          (merge p {owner: new-owner})
        )
        (print { event: "ownership-transferred", package-id: package-id, new-owner: new-owner })
        (ok true)
      )
      (err ERR-NO-PACKAGE)
    )
  )
)

(define-public (deactivate-package 
  (package-id (string-ascii 32))
)
  (let ((pkg (map-get? packages {package-id: package-id})))
    (match pkg
      p
      (begin
        (asserts! (is-eq (get owner p) tx-sender) (err ERR-UNAUTHORIZED))
        (map-set packages {package-id: package-id}
          (merge p {is-active: false})
        )
        (print { event: "package-deactivated", package-id: package-id })
        (ok true)
      )
      (err ERR-NO-PACKAGE)
    )
  )
)

(define-public (register-multiple-packages 
  (packages-list (list 50 {id: (string-ascii 32), status: (string-ascii 20), uri: (string-utf8 256), loc: (string-utf8 100), cur: (string-ascii 10), w: uint, dim: (string-ascii 20), ins: uint, rec: principal, sen: principal, track: (string-ascii 50), orig: (string-utf8 100), dest: (string-utf8 100)}))
)
  (fold register-package-iter packages-list (ok u0))
)

(define-private (register-package-iter 
  (item {id: (string-ascii 32), status: (string-ascii 20), uri: (string-utf8 256), loc: (string-utf8 100), cur: (string-ascii 10), w: uint, dim: (string-ascii 20), ins: uint, rec: principal, sen: principal, track: (string-ascii 50), orig: (string-utf8 100), dest: (string-utf8 100)})
  (prev (response uint uint))
)
  (match prev
    count
    (let ((res (register-package (get id item) (get status item) (get uri item) (get loc item) (get cur item) (get w item) (get dim item) (get ins item) (get rec item) (get sen item) (get track item) (get orig item) (get dest item))))
      (match res
        success (ok (+ count u1))
        error error
      )
    )
    error error
  )
)

(define-read-only (get-package-info (package-id (string-ascii 32)))
  (map-get? packages {package-id: package-id})
)

(define-read-only (package-exists? (package-id (string-ascii 32)))
  (is-some (map-get? packages {package-id: package-id}))
)

(define-read-only (is-package-owner (package-id (string-ascii 32)) (who principal))
  (let ((pkg (unwrap! (get-package-info package-id) false)))
    (is-eq (get owner pkg) who)
  )
)

(define-read-only (get-package-history (package-id (string-ascii 32)) (index uint))
  (map-get? package-history {package-id: package-id, index: index})
)

(define-read-only (get-history-length (package-id (string-ascii 32)))
  (unwrap! (map-get? history-index {package-id: package-id}) u0)
)

(define-read-only (get-last-update (package-id (string-ascii 32)))
  (map-get? package-updates {package-id: package-id})
)

(define-read-only (get-contract-stats)
  {
    total-packages: (var-get next-id),
    max-packages: (var-get max-packages),
    creation-fee: (var-get creation-fee)
  }
)