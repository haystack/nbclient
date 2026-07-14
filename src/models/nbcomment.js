import htmlToText from 'html-to-text'
import axios from 'axios'
import { CommentVisibility, CommentAnonymity } from './enums.js'
import { compare } from '../utils/compare-util.js'
import * as DomUtil from '../utils/dom-util.js'

/** Class representing a comment (thread head or reply) in NB. */
class NbComment {
    /**
     * Create a range of text in NB.
     * @param {Object} data
     * @param {?String} data.id - comment ID, sets {@link NbComment#id}
     * @param {?NbRange} data.range - range of text, sets {@link NbComment#range}
     * @param {?HtmlRect} drawAnnotationRect - HTML rect element for the draw annotation {@link NbComment#drawAnnotationRect}
     * @param {?HtmlSvg} drawAnnotationSvg - SVG element in which to insert the rect {@link NbComment#drawAnnotationSvg}
     * @param {Number} videoAnnotationStartTime - start time of the video annotation {@link NbComment#videoAnnotationStartTime}
     * @param {Number} videoAnnotationEndTime - end time of the video annotation {@link NbComment#videoAnnotationEndTime}
     * @param {?NbComment} data.parent - comment this replies to, sets {@link NbComment#parent}
     * @param {?String} data.timestamp - posted timestamp, sets {@link NbComment#timestamp}
     * @param {String} data.author - the author's user ID, sets {@link NbComment#author}
     * @param {String} data.authorName - the author's display name, sets {@link NbComment#authorName}
     * @param {Boolean} data.instructor - true if the author is an instructor, sets {@link NbComment#instructor}
     * @param {Boolean} data.ta - true if the author is a ta, sets {@link NbComment#ta}
     * @param {String} data.html - HTML string of the comment content, sets {@link NbComment#html}
     * @param {Array<String>} data.hashtags - array of IDs for hashtags in this comment, sets {@link NbComment#hashtags}
     * @param {Array<String>} data.people - array of user IDs for people tagged in this comment, sets {@link NbComment#people}
     * @param {CommentVisibility} data.visibility - who can view this comment, sets {@link NbComment#visibility}
     * @param {CommentAnonymity} data.anonymity - how the author is identified, sets {@link NbComment#anonymity}
     * @param {Boolean} data.replyRequestedByMe - true if the current user requested reply for this comment, sets {@link NbComment#replyRequestedByMe}
     * @param {Boolean} data.replyRequestedByTA - true if a TA requested reply for this comment, sets {@link NbComment#replyRequestedByTA}
     * @param {Number} data.replyRequestCount - total reply requests for this comment, sets {@link NbComment#replyRequestCount}
     * @param {Boolean} data.starredByMe - true if the current user upvoted this comment, sets {@link NbComment#upvotedByMe}
     * @param {Number} data.starCount - total upvotes for this comment, sets {@link NbComment#upvoteCount}
     * @param {Boolean} data.seenByMe - true if the current user's seen this comment, sets {@link NbComment#seenByMe}
     * @param {Boolean} data.bookmarked - true if the current user bookmarked this comment, sets {@link NbComment#bookmarked}
     * @param {Object} data.spotlight
     * @param {Object} data.systemSpotlight
     * @param {Boolean} data.isSync - true if the comment added to the user synchronously
     * @param {Boolean} data.hasSync - true if this a headComment and has a comment that was added to the user synchronously
     * @param {String} data.type - type of comment (text, audio, video)
     * @param {Blob} data.mediaBlob - blob of recoreded comment
     * @param {String} data.mediaPath - url of audio comment
     */
    constructor(data, annotationsData, sessionUserId, sessionUserFollowings) {
        /**
         * ID of this comment. If this is a new comment,
         * null and set later in {@link NbComment#submitAnnotation}.
         * @name NbComment#id
         * @type ?String
         */
        this.id = data.id

        /**
         * Range of text corresponding to this comment. Null if this is a reply.
         * @name NbComment#range
         * @type ?NbRange
         */
        this.range = data.range

        /**
         * HTML rect element for the draw annotation. Null if not a draw annotation.
         * @name NbComment#drawAnnotationRect
         * @type ?HtmlRect
         */
        this.drawAnnotationRect = data.drawAnnotationRect

        /**
         * SVG element in which to insert the rect. Null if not a draw annotation.
         * @name NbComment#drawAnnotationSvg
         * @type ?HtmlSvg
         */
        this.drawAnnotationSvg = data.drawAnnotationSvg

        /**
         * Start time of the video annotation. Null if not a video annotation.
         * @name NbComment#videoAnnotationStartTime
         * @type ?Number
         */
        this.videoAnnotationStartTime = data.videoAnnotationStartTime

        /**
         * End time of the video annotation. Null if not a video annotation.
         * @name NbComment#videoAnnotationEndTime
         * @type ?Number
         */
        this.videoAnnotationEndTime = data.videoAnnotationEndTime

        /**
         * Comment this replies to. Null if this is a thread head.
         * @name NbComment#parent
         * @type ?NbComment
         */
        this.parent = data.parent

        /**
         * List of replies made to this comment. If this is NOT a new comment,
         * loaded asynchronously via {@link NbComment#loadReplies}.
         * @name NbComment#children
         * @type Array<NbComment>
         * @default []
         */
        this.children = []
        if (this.id) {
            this.loadReplies(annotationsData, sessionUserId, sessionUserFollowings)
        }

        /**
         * Timestamp when this comment was posted. If this is a new comment,
         * null and set to the current time.
         * @name NbComment#timestamp
         * @type String
         * @default Date.now()
         */
        if (data.timestamp) {
            let date = new Date(data.timestamp.replace(' ', 'T'))
            this.timestamp = date.getTime()
        } else {
            this.timestamp = Date.now()
        }

        /**
         * User ID of this comment's author.
         * @name NbComment#author
         * @type String
         */
        this.author = data.author

        /**
         * Display name (first + last name) of this comment's author.
         * @name NbComment#authorName
         * @type String
         */
        this.authorName = data.authorName

        /**
         * Flag for instructor comment. True if the author is an instructor.
         * @name NbComment#instructor
         * @type Boolean
         */
        this.instructor = data.instructor

        /**
         * Flag for ta comment. True if the author is a ta.
         * @name NbComment#ta
         * @type Boolean
         */
        this.ta = data.ta

        /**
         * HTML string of this comment's content.
         * @name NbComment#html
         * @type String
         */
        this.html = data.html

        /**
         * Array of hashtag IDs for the hashtags used in this comment.
         * @name NbComment#hashtags
         * @type Array<String>
         */
        this.hashtags = data.hashtags

        /**
         * Array of user IDs for people tagged in this comment.
         * @name NbComment#people
         * @type Array<String>
         */
        this.people = data.people

        /**
         * Flag for who can view this comment.
         * @name NbComment#visibility
         * @type CommentVisibility
         */
        this.visibility = data.visibility

        /**
         * Flag for how the author is identified.
         * @name NbComment#anonymity
         * @type CommentAnonymity
         */
        this.anonymity = data.anonymity

        /**
         * Flag for whether the comment has been endorsed.
         * @name NbComment#endorsed
         * @type Boolean
         */
        this.endorsed = data.endorsed

        /**
         * Flag for whether the comment has been endorsed by TA.
         * @name NbComment#taEndorsed
         * @type Boolean
         */
        this.taEndorsed = data.taEndorsed

        /**
         * Flag for followed user. True if the current user's follows author of this comment.
         * @name NbComment#followed
         * @type Boolean
         */
        this.followed = data.followed

        /**
         * Flag for the current user's reply request.
         * True if the current user requested reply for this comment.
         * @name NbComment#replyRequestedByMe
         * @type Boolean
         */
        this.replyRequestedByMe = data.replyRequestedByMe

        /**
         * Flag a TA's reply request.
         * True if a TA requested reply for this comment.
         * @name NbComment#replyRequestedByMe
         * @type Boolean
         */
        this.replyRequestedByTA = data.replyRequestedByTA

        /**
         * Total number of reply requests for this comment.
         * @name NbComment#replyRequestCount
         * @type Number
         */
        this.replyRequestCount = data.replyRequestCount

        /**
         * Flag for the current user's upvote.
         * True if the current user upvoted this comment.
         * @name NbComment#upvotedByMe
         * @type Boolean
         */
        this.upvotedByMe = data.starredByMe

        /**
         * Total number of upvotes for this comment.
         * @name NbComment#upvoteCount
         * @type Number
         */
        this.upvoteCount = data.starCount

        /**
         * Flag for seen comment. True if the current user's seen this comment.
         * @name NbComment#seenByMe
         * @type Boolean
         */
        this.seenByMe = data.seenByMe

        /**
         * Flag for bookmark. True if the current user's bookmarked this comment.
         * @name NbComment#bookmarked
         * @type Boolean
         */
        this.bookmarked = data.bookmarked

        this.instructorVotes = data.instructorVotes
        this.taVotes = data.taVotes

        /**
         * This comment's content in plaintext, set in {@link NbComment#setText}.
         * @name NbComment#text
         * @type String
         */
        /**
         * Total number of words in this comment's content,
         * set in {@link NbComment#setText}.
         * @name NbComment#wordCount
         * @type Number
         */
        this.setText()

        if (data.type) {
            this.type = data.type
        } else {
            this.type = 'text'
        }

        if (data.media) {
            this.type = data.media.type
            this.mediaPath = data.media.filepath
        }

        this.spotlight = data.spotlight
        this.systemSpotlight = null
        this.usersTyping = []
        this.associatedNotification = null
        this.isSync = false
        this.hasSync = false

        this.mediaBlob = data.mediaBlob

        if (data.isNeedProcessingFromClientSide) {
            this.replyRequestedByMe = data.ReplyRequesters.reduce((bool, user) => bool || user.id == sessionUserId, false)
            this.upvotedByMe = data.Starrers.reduce((bool, user) => bool || user.id == sessionUserId, false)
            this.seenByMe = data.SeenUsers.reduce((bool, user) => bool || user.id == sessionUserId, false)
            this.bookmarked = data.Bookmarkers.reduce((bool, user) => bool || user.id == sessionUserId, false)
            this.followed = sessionUserFollowings.reduce((bool, user) => bool || user.follower_id == this.author, false)
        }

    }

    /**
     * Set {@link NbComment#text} and {@link NbComment#wordCount}
     * using this comment's content defined in {@link NbComment#html}.
     */
    setText() {
        if (this.html.includes('ql-formula')) { // work around for latex formula
            let temp = document.createElement('div')
            temp.innerHTML = this.html
            for (let formula of temp.querySelectorAll('span.ql-formula')) {
                let span = document.createElement('span')
                span.textContent = formula.getAttribute('data-value')
                formula.parentNode.replaceChild(span, formula)
            }
            this.text = temp.textContent
        } else {
            this.text = htmlToText.fromString(this.html, { wordwrap: false })
        }
        this.wordCount = this.text.split(' ').length
    }

    /**
     * Save this comment as a new comment on the backend.
     * On success, set {@link NbComment#id}. If this is a thread head,
     * {@link NbComment#loadReplies} will be called to also load replies.
     */
    submitAnnotation(classId, sourceUrl, threadViewInitiator = 'NONE', thread = {}, activeClass = {}, user = {}, onLogNb = () => { }) {
        const token = localStorage.getItem("nb.user");
        if (!this.parent) {
            let data = {}
            if (this.drawAnnotationRect) {
                const boundingBox = this.drawAnnotationSvg.getBoundingClientRect()
                // Store ratios to account for image resizing
                this.drawAnnotationRect.x_offset = this.drawAnnotationRect.x_offset / boundingBox.width
                this.drawAnnotationRect.y_offset = this.drawAnnotationRect.y_offset / boundingBox.height
                this.drawAnnotationRect.width = this.drawAnnotationRect.width / boundingBox.width
                this.drawAnnotationRect.height = this.drawAnnotationRect.height / boundingBox.height
                const serializedSvgElem = DomUtil.getXpathFromNode(this.drawAnnotationSvg, document).replace(/\/svg(\[\d+\])/g, '/svg:svg$1')
                data = {
                    url: sourceUrl,
                    class: classId,
                    content: this.html,
                    drawAnnotationRect: this.drawAnnotationRect,
                    drawAnnotationSvg: serializedSvgElem,
                    author: this.author,
                    tags: this.hashtags,
                    userTags: this.people,
                    visibility: CommentVisibility[this.visibility],
                    anonymity: CommentAnonymity[this.anonymity],
                    endorsed: this.endorsed,
                    replyRequest: this.replyRequestedByMe,
                    star: this.upvotedByMe,
                    bookmark: this.bookmarked,
                    type: 'text'
                }
            } else {
                data = {
                    url: sourceUrl,
                    class: classId,
                    content: this.html,
                    range: this.range.serialize(),
                    author: this.author,
                    tags: this.hashtags,
                    userTags: this.people,
                    visibility: CommentVisibility[this.visibility],
                    anonymity: CommentAnonymity[this.anonymity],
                    endorsed: this.endorsed,
                    replyRequest: this.replyRequestedByMe,
                    star: this.upvotedByMe,
                    bookmark: this.bookmarked,
                    type: 'text'
                }
            }

            if (this.videoAnnotationStartTime != null) {
                data.videoAnnotationStartTime = this.videoAnnotationStartTime
                data.videoAnnotationEndTime = this.videoAnnotationEndTime
            }

            if (this.type === 'text') {
                const headers = { headers: { Authorization: 'Bearer ' + token } }

                return axios.post('/api/annotations/annotation', data, headers).then(res => {
                    this.id = res.data.id
                    this.logNbEvent('NEW_ANNOTATION', this, activeClass, user, 'NONE', onLogNb)
                })
            } else if (this.type === 'audio') {
                data.type = 'audio'
                let formData = new FormData()
                formData.append('file', this.mediaBlob)
                formData.append('annotation', JSON.stringify(data))
                const headers = { headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'multipart/form-data', } }

                return axios.post('/api/annotations/media/annotation', formData, headers).then(res => {
                    this.id = res.data.id
                    this.mediaPath = res.data.Media.filepath
                    this.logNbEvent('NEW_ANNOTATION_AUDIO', this, activeClass, user, 'NONE', onLogNb)
                })
            }
        } else {
            const data = {
                url: sourceUrl,
                class: classId,
                content: this.html,
                author: this.author,
                tags: this.hashtags,
                userTags: this.people,
                visibility: CommentVisibility[this.visibility],
                anonymity: CommentAnonymity[this.anonymity],
                endorsed: this.endorsed,
                replyRequest: this.replyRequestedByMe,
                star: this.upvotedByMe,
                bookmark: this.bookmarked
            }

            if (this.type === 'text') {
                const headers = { headers: { Authorization: 'Bearer ' + token } }

                return axios.post(`/api/annotations/reply/${this.parent.id}`, data, headers).then(res => {
                    this.id = res.data.id
                    this.logNbEvent('REPLY', thread, activeClass, user, threadViewInitiator, onLogNb)
                })
            } else if (this.type === 'audio') {
                data.type = 'audio'
                let formData = new FormData()
                formData.append('file', this.mediaBlob)
                formData.append('annotation', JSON.stringify(data))
                const headers = { headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'multipart/form-data', } }

                return axios.post(`/api/annotations/media/reply/${this.parent.id}`, formData, headers).then(res => {
                    this.id = res.data.id
                    this.mediaPath = res.data.Media.filepath
                    this.logNbEvent('REPLY_AUDIO', thread, activeClass, user, threadViewInitiator, onLogNb)
                })
            }

        }
    }

    /**
     * Async load replies to this comment and add to {@link NbComment#children}.
     * Replies are sorted in the ascending order of {@link NbComment#timestamp}.
     */
    loadReplies(annotationsData, sessionUserId, sessionUserFollowings) {
        if (this.id in annotationsData) { // {thread_id: [children]}
            this.children = annotationsData[this.id].map(item => {
                item.parent = this
                return new NbComment(item, annotationsData, sessionUserId, sessionUserFollowings)
            })
            this.children.sort(compare('timestamp'))
        }
    }

    /**
     * Count total number of replies to this comment recursively,
     * including replies to the replies to this comment, etc.
     * @return {Number} Total number of replies to this comment
     */
    countAllReplies() {
        let total = this.children.length
        for (let child of this.children) {
            total += child.countAllReplies()
        }
        return total
    }

    /**
     * Count total number of reply requests to this comment recursively,
     * including reply requests to the replies to this comment, etc.
     * @return {Number} Total number of reply requests to this comment
     */
    countAllReplyReqs() {
        let total = this.replyRequestCount
        for (let child of this.children) {
            total += child.countAllReplyReqs()
        }
        return total
    }

    /**
     * Count total number of upvotes to this comment recursively,
     * including upvotes to the replies to this comment, etc.
     * @return {Number} Total number of upvotes to this comment
     */
    countAllUpvotes() {
        let total = this.upvoteCount
        for (let child of this.children) {
            total += child.countAllUpvotes()
        }
        return total
    }

    /**
     * Check recursively if this comment (or descendant) contains the given text.
     *
     * @param {String} text
     * @return {Boolean} True if the given text (case insensitive) is found
     */
    hasText(text) {
        if (this.text.toLowerCase().includes(text.toLowerCase())) {
            return true
        }
        for (let child of this.children) {
            if (child.hasText(text)) {
                return true
            }
        }
        return false
    }

    /**
     * Check recursively if this comment (or descendant)
     * has {@link NbComment#authorName} containing the given text.
     *
     * If the given text starts with '@' and other characters follow
     * (autocompleted user names), the first '@' character is ignored.
     *
     * @param {String} text
     * @return {Boolean} True if the given text (case insensitive) is found
     */
    hasAuthor(text) {
        let searchText = text.toLowerCase()
        if (searchText.length > 1 && searchText.charAt(0) === '@') {
            // for autocompleted name
            searchText = searchText.substring(1)
        }
        if (this.authorName.toLowerCase().includes(searchText)) {
            return true
        }
        for (let child of this.children) {
            if (child.hasAuthor(text)) {
                return true
            }
        }
        return false
    }

    /**
     * Check recursively if this comment (or descendant) is bookmarked by the current user.
     * @return {Boolean} True if this comment (or descendant) is bookmarked
     */
    hasBookmarks() {
        if (this.bookmarked) {
            return true
        }
        for (let child of this.children) {
            if (child.hasBookmarks()) {
                return true
            }
        }
        return false
    }

    /**
     * Check recursively if this comment (or descendant) contains the hashtag
     * defined by the given hashtag ID.
     *
     * @param {String} hashtag - hashtag ID
     * @return {Boolean} True if the given hashtag is found
     */
    hasHashtag(hashtag) {
        if (this.hashtags.includes(hashtag)) {
            return true
        }
        for (let child of this.children) {
            if (child.hasHashtag(hashtag)) {
                return true
            }
        }
        return false
    }

    /**
     * Check recursively if this comment (or descendant) tags the user
     * defined by the given user ID.
     *
     * @param {String} userID - user ID
     * @return {Boolean} True if the given user is tagged
     */
    hasUserTag(userID) {
        if (this.people.includes(userID)) {
            return true
        }
        for (let child of this.children) {
            if (child.hasUserTag(userID)) {
                return true
            }
        }
        return false
    }

    /**
     * Check recursively if this comment (or descendant) is authored by instructor.
     * @return {Boolean} True if this comment (or descendant) is authored by instructor
     */
    hasInstructorPost() {
        if (this.instructor && !this.isAnonymous()) { return true }
        for (let child of this.children) {
            if (child.hasInstructorPost()) {
                return true
            }
        }
        return false
    }

    /**
     * Check recursively if this comment (or descendant) is authored by ta.
     * @return {Boolean} True if this comment (or descendant) is authored by ta
     */
      hasTAPost() {
        if (this.ta && !this.isAnonymous()) { return true }
        for (let child of this.children) {
            if (child.hasTAPost()) {
                return true
            }
        }
        return false
    }

    isSpotlighted() {
        if (this.systemSpotlight || this.spotlight) {
            return true
        }
        return false
    }

    /**
     * Check recursively if this comment (or descendant) is authored by the user
     * defined by the given user ID.
     *
     * @param {String} userID - user ID
     * @return {Boolean} True if the given user authored this comment (or descendant)
     */
    hasUserPost(userID) {
        if (this.author === userID) { return true }
        for (let child of this.children) {
            if (child.hasUserPost(userID)) {
                return true
            }
        }
        return false
    }

    /**
     * Check recursively if this comment (or descendant) has any reply requests.
     * @return {Boolean} True if this comment (or descendant) has any reply requests.
     */
    hasReplyRequests() {
        if (this.replyRequestCount > 0) { return true }
        for (let child of this.children) {
            if (child.hasReplyRequests()) {
                return true
            }
        }
        return false
    }

    /**
     * Check recursively if this comment (or descendant) has any reply requests by the current user.
     * @return {Boolean} True if this comment (or descendant) has any reply requests by the current user.
     */
    hasMyReplyRequests() {
        if (this.replyRequestedByMe) { return true }
        for (let child of this.children) {
            if (child.hasMyReplyRequests()) {
                return true
            }
        }
        return false
    }

    /**
     * Check recursively if this comment (or descendant) has any reply requests by a TA.
     * @return {Boolean} True if this comment (or descendant) has any reply requests by a TA.
     */
    hasTAReplyRequests() {
        if (this.replyRequestedByTA) { return true }
        for (let child of this.children) {
            if (child.hasTAReplyRequests()) {
                return true
            }
        }
        return false
    }

    /**
     * Check recursively if this comment (or descendant) has any upvotes.
     * @return {Boolean} True if this comment (or descendant) has any upvotes.
     */
    hasUpvotes() {
        if (this.upvoteCount > 0) { return true }
        for (let child of this.children) {
            if (child.hasUpvotes()) {
                return true
            }
        }
        return false
    }

    /**
     * Check recursively if this comment (or descendant) has any upvotes by the current user.
     * @return {Boolean} True if this comment (or descendant) has any upvotes by the current user.
     */
    hasMyUpvotes() {
        if (this.upvotedByMe) { return true }
        for (let child of this.children) {
            if (child.hasMyUpvotes()) {
                return true
            }
        }
        return false
    }

    isFollowed() {
        if (this.followed) { return true }

        for (let child of this.children) {
            if (child.isFollowed()) {
                return true
            }
        }
        return false
    }

    /**
     * Check recursively if this comment (or descendant) hasn't been seen by the current user.
     * @return {Boolean} True if this comment (or descendant) hasn't been seen by the current user
     */
    isUnseen() {
        if (!this.seenByMe) { return true }
        for (let child of this.children) {
            if (child.isUnseen()) {
                return true
            }
        }
        return false
    }

    /**
     * Check if this comment has question (question requested or question tag).
     * @return {Boolean} True if this comment (or descendant) is question
     */

    isQuestion() {
        if (this.replyRequestCount > 0 || this.text.toLowerCase().includes('#question') || this.text.toLowerCase().includes('?')) {
            return true
        }

        return false
    }

    isAnonymous() {
        if (this.anonymity === 'ANONYMOUS') {
            return true
        }

        return false
    }

    isEndorsed(){
        if(this.endorsed) { return true }
        for (let child of this.children) {
          if (child.isEndorsed()) {
            return true
          }
        }
        return false
    }

    isTAEndorsed(){
        if(this.taEndorsed) { return true }
        for (let child of this.children) {
          if (child.isTAEndorsed()) {
            return true
          }
        }
        return false
    }

    getAllAuthors() {
        let authors = new Set([this.author])
        for (let child of this.children) {
            for (let author of child.getAllAuthors()) {
                authors.add(author)
            }
        }
        return authors
    }

    getMostRecentTimeStamp() {
        let mostRecentTimeStamp = this.timestamp
        for (let child of this.children) {
            let childTimeStamp = child.getMostRecentTimeStamp()
            if (childTimeStamp > mostRecentTimeStamp) {
                mostRecentTimeStamp = childTimeStamp
            }
        }
        return mostRecentTimeStamp
    }

    getChildComment(annotationId) {
        if (this.id === annotationId) {
            return this
        }
        for (let child of this.children) {
            let res = child.getChildComment(annotationId)
            if (res !== null) {
                return res
            }
        }
        return null
    }

    getMostRecentPost() {
        let mostRecentThread = this
        for (let child of this.children) {
            let childMostRecentThread = child.getMostRecentPost()
            if (childMostRecentThread.timestamp > mostRecentThread.timestamp) {
                mostRecentThread = childMostRecentThread
            }
        }
        return mostRecentThread
    }

    getInstructorPost() {
        if (this.instructor && !this.seenByMe) { return this } // if unseen and is instructor post, return
        for (let child of this.children) {
            let res = child.getInstructorPost()
            if (res !== null) {
                return res
            }
        }
        return null
    }

    getUserTagPost(userID) {
        if (this.people.includes(userID) && !this.seenByMe) { // if unseen and comment has user tag with userID
            return this
        }
        for (let child of this.children) {
            let res = child.getUserTagPost(userID)
            if (res !== null) {
                return res
            }
        }
        return null
    }

    getReplyRequestResponsePost(userID) { // if unseen comment and is responding to a reply request by a userID
        if (!this.seenByMe && this.parent !== null) {
            if (this.parent.author === userID && this.parent.replyRequestedByMe) {
                return this
            }
        }
        for (let child of this.children) {
            let res = child.getReplyRequestResponsePost(userID)
            if (res !== null) {
                return res
            }
        }
        return null
    }

    getMyAuthorReplies(myAuthorId) { // if any comment in this thread is unseen & replying to a thread by the authorId
        if (!this.seenByMe && this.parent !== null && this.parent.author === myAuthorId) {
            return this
        }
        for (let child of this.children) {
            let res = child.getMyAuthorReplies(myAuthorId)
            if (res != null) {
                return res
            }
        }
        return null
    }

    /**
     * Mark this comment and all its descendants as seen by the current user.
     */
    markSeenAll() { // mark this comment and all replies 'seen'
        if (!this.seenByMe) {
            this.seenByMe = true
            const token = localStorage.getItem("nb.user");
            const headers = { headers: { Authorization: 'Bearer ' + token } }
            axios.post(`/api/annotations/seen/${this.id}`, {}, headers)
        }
        for (let child of this.children) {
            child.markSeenAll()
        }
    }

    /**
     * Toggle the upvote for this comment by the current user.
     */
    async toggleUpvote(threadViewInitiator = 'NONE', thread = {}, activeClass = {}, user = {}, onLogNb = () => { }) {
        const currentClass = JSON.parse(localStorage.getItem("nbc.current.class"));

        if(!this.upvoteCount){
            this.upvoteCount = 0
        }
        
        if (this.upvotedByMe) {
            this.upvoteCount -= 1
            this.upvotedByMe = false
        } else {
            this.upvoteCount += 1
            this.upvotedByMe = true

            this.logNbEvent('STAR', thread, activeClass, user, threadViewInitiator, onLogNb)
        }
        if (this.id) {
            const token = localStorage.getItem("nb.user");
            const headers = { headers: { Authorization: 'Bearer ' + token } }
            await axios.post(`/api/annotations/star/${this.id}`, { 
                star: this.upvotedByMe,
                url: currentClass.url,
                class: currentClass.class
             }, headers)
        }

        if (user.role === 'instructor'){
            this.toggleEndorsed();
        }

        if (user.role === 'ta'){
            this.toggleTAEndorsed();
        }
    }

    /**
     * Toggle the reply request for this comment by the current user.
     */
    toggleReplyRequest(threadViewInitiator = 'NONE', thread = {}, activeClass = {}, user = {}, onLogNb = () => { }) {
        if (this.replyRequestedByMe) {
            this.replyRequestCount -= 1
            this.replyRequestedByMe = false
        } else {
            this.replyRequestCount += 1
            this.replyRequestedByMe = true

            this.logNbEvent('REPLY_REQUEST', thread, activeClass, user, threadViewInitiator, onLogNb)
        }
        if (this.id) {
            const token = localStorage.getItem("nb.user");
            const headers = { headers: { Authorization: 'Bearer ' + token } }
            axios.post(`/api/annotations/replyRequest/${this.id}`, { replyRequest: this.replyRequestedByMe }, headers)
        }
    }

    /**
     * Toggle the bookmark for this comment by the current user.
     */
    toggleBookmark(threadViewInitiator = 'NONE', thread = {}, activeClass = {}, user = {}, onLogNb = () => { }) {
        if (!this.bookmarked) {
            this.logNbEvent('BOOKMARK', thread, activeClass, user, threadViewInitiator, onLogNb)
        }

        this.bookmarked = !this.bookmarked
        if (this.id) {
            const token = localStorage.getItem("nb.user");
            const headers = { headers: { Authorization: 'Bearer ' + token } }
            axios.post(`/api/annotations/bookmark/${this.id}`, { bookmark: this.bookmarked }, headers)
        }
    }

    /**
    * Toggle the endorsed for this comment by the current user.
    */
    toggleEndorsed() {
        if (this.endorsed && !this.upvotedByMe) {
            this.instructorVotes -= 1
            
            if (this.instructorVotes == 0){
                this.endorsed = false
                this.updateEndorsed()
            }
        } else if (this.endorsed && this.upvotedByMe) {
            this.instructorVotes += 1
        } else {
            this.endorsed = true
            this.instructorVotes += 1
            this.updateEndorsed()
        }
  
    }

    /**
    * Toggle the TA endorsed for this comment by the current user.
    */
    toggleTAEndorsed() {
        if (this.taEndorsed && !this.upvotedByMe) {
            this.taVotes -= 1
            
            if (this.taVotes == 0){
                this.taEndorsed = false
            }
        } else if (this.taEndorsed && this.upvotedByMe) {
            this.taVotes += 1
        } else {
            this.taEndorsed = true
            this.taVotes += 1
        }
  
    }

    updateEndorsed () {
        if (this.id) {
            const currentClass = JSON.parse(localStorage.getItem("nbc.current.class"));
            const token = localStorage.getItem("nb.user");
            const headers = { headers: { Authorization: 'Bearer ' + token } }
            return axios.put(`/api/annotations/annotation/${this.id}`, {
                content: this.html,
                tags: this.hashtags,
                userTags: this.people,
                visibility: CommentVisibility[this.visibility],
                anonymity: CommentAnonymity[this.anonymity],
                endorsed: this.endorsed,
                replyRequest: this.replyRequestedByMe,
                url: currentClass.url,
                class: currentClass.class
            }, headers)
        }
    }

    logNbEvent(event, comment, activeClass, user, threadViewInitiator, onLogNb = () => { }) {
        onLogNb(event, threadViewInitiator, comment)

        try {
            if (['NEW_ANNOTATION', 'NEW_ANNOTATION_AUDIO', 'REPLY_AUDIO', 'PLAY_MEDIA_AUDIO'].includes(event)) { return } // no need to log it in spotlight log

            const headComment = this.getHeadComment(this)
            const spotlightType = headComment.systemSpotlight ? headComment.systemSpotlight.type : headComment.spotlight.type
            const source = window.location.pathname === '/nb_viewer.html' ? window.location.href : window.location.origin + window.location.pathname
            const token = localStorage.getItem("nb.user");
            const config = { headers: { Authorization: 'Bearer ' + token }, params: { url: source } }

            axios.post(`/api/spotlights/log`, {
                spotlight_id: threadViewInitiator !== 'SPOTLIGHT' || headComment.systemSpotlight ? null : headComment.spotlight.id,
                action: event.toUpperCase(),
                type: threadViewInitiator !== 'SPOTLIGHT' ? threadViewInitiator : spotlightType.toUpperCase(),
                annotation_id: headComment.id,
                class_id: activeClass.id,
                role: user.role.toUpperCase()
            }, config)
        } catch (error) {}
    }

    getHeadComment(comment) {
        if (!comment.parent) return comment
        return this.getHeadComment(comment.parent)
    }

    /**
     * Update the content and settings of this comment and save changes to the backend.
     *
     * @param {Object} data
     * @param {String} data.timestamp - new timestamp, sets {@link NbComment#timestamp}
     * @param {String} data.html - new HTML string of content, sets {@link NbComment#html}
     * @param {Array<String>} data.hashtags - new list of hashtags used, sets {@link NbComment#hashtags}
     * @param {Array<String>} data.people - new list of users tagged, sets {@link NbComment#people}
     * @param {CommentVisibility} data.visibility - new visibility flag, sets {@link NbComment#visibility}
     * @param {CommentAnonymity} data.anonymity - new anonymity flag, sets {@link NbComment#anonymity}
     * @param {Boolean} ddata.replyRequestedByMe - new reply request status by the current user,
     *   sets {@link NbComment#replyRequestedByMe} and {@link NbComment#replyRequestCount}
     */
    saveUpdates(data, classId, source) {
        this.timestamp = data.timestamp
        this.html = data.html
        this.hashtags = data.mentions.hashtags
        this.people = data.mentions.users
        this.visibility = data.visibility
        this.anonymity = data.anonymity
        this.endorsed = data.endorsed
        if (this.replyRequestedByMe !== data.replyRequested) {
            this.replyRequestedByMe = data.replyRequested
            this.replyRequestCount += data.replyRequested ? 1 : -1
        }
        if (this.upvotedByMe !== data.upvotedByMe) {
            this.upvotedByMe = data.upvotedByMe
            this.upvoteCount += data.upvotedByMe ? 1 : -1
        }
        this.setText()
        const token = localStorage.getItem("nb.user");
        const headers = { headers: { Authorization: 'Bearer ' + token } }
        const body = {
            class: classId,
            url: source,
            content: this.html,
            tags: this.hashtags,
            userTags: this.people,
            visibility: CommentVisibility[this.visibility],
            anonymity: CommentAnonymity[this.anonymity],
            endorsed: this.endorsed,
            replyRequest: this.replyRequestedByMe,
            starredByMe: this.upvotedByMe,
        }

        return axios.put(`/api/annotations/annotation/${this.id}`, body, headers)
    }

    /**
     * Remove the reply from this comment.
     * @param {NbComment} child - reply to be removed
     */
    removeChild(child) {
        let idx = this.children.indexOf(child)
        if (idx >= 0) {
            this.children.splice(idx, 1)
            if (child.id) {
                const token = localStorage.getItem("nb.user");
                const headers = { headers: { Authorization: 'Bearer ' + token } }
                axios.delete(`/api/annotations/annotation/${child.id}`, headers)
            }
        }
    }
}

export default NbComment
