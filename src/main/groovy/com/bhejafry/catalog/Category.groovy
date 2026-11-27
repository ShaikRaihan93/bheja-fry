package com.bhejafry.catalog

enum Category {
    FOCUS('Focus'), MEMORY('Memory'), MATH('Math'), LANGUAGE('Language'), EXECUTIVE('Executive'), MIND('Mind Kitchen')

    final String label
    Category(String label) { this.label = label }

    /** Categories that count towards the Bheja Score and can appear in the daily picks. */
    static List<Category> scored() { [FOCUS, MEMORY, MATH, LANGUAGE, EXECUTIVE] }
}
